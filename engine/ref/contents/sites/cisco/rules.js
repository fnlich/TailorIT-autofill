var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "FORM_SELECTOR", () => FORM_SELECTOR),
  parcelHelpers.export(exports, "FIELD_CONTAINER_SELECTOR", () => FIELD_CONTAINER_SELECTOR),
  parcelHelpers.export(exports, "CONTINUE_BUTTON_SELECTOR", () => CONTINUE_BUTTON_SELECTOR),
  parcelHelpers.export(exports, "RESUME_FILE_INPUT_SELECTOR", () => RESUME_FILE_INPUT_SELECTOR),
  parcelHelpers.export(
    exports,
    "RESUME_UPLOADED_LINK_SELECTOR",
    () => RESUME_UPLOADED_LINK_SELECTOR
  ),
  parcelHelpers.export(exports, "RESUME_DELETE_SELECTOR", () => RESUME_DELETE_SELECTOR),
  parcelHelpers.export(exports, "isActuallyVisible", () => isActuallyVisible),
  parcelHelpers.export(exports, "getCurrentCiscoStep", () => getCurrentCiscoStep),
  parcelHelpers.export(exports, "getStepInfo", () => getStepInfo),
  parcelHelpers.export(exports, "getFormRoot", () => getFormRoot),
  parcelHelpers.export(exports, "getCiscoRegularFillRules", () => getCiscoRegularFillRules),
  parcelHelpers.export(exports, "getArrayContainer", () => getArrayContainer),
  parcelHelpers.export(exports, "getCompositeItemFieldsets", () => getCompositeItemFieldsets),
  parcelHelpers.export(exports, "getCompositeRules", () => getCompositeRules),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(
    exports,
    "getAdditionalFormSnapshotData",
    () => getAdditionalFormSnapshotData
  ),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _observer = require("~contents/methods/observer");
let FORM_SELECTOR = 'form.rjsf[data-ot-ignore="true"], form.rjsf',
  FIELD_CONTAINER_SELECTOR = ".form-group.field",
  CONTINUE_BUTTON_SELECTOR = 'button#next, button[atm-id="submit-button"]',
  RESUME_FILE_INPUT_SELECTOR = ".resume-upload-wrapper input[type='file'], input[type='file']",
  RESUME_UPLOADED_LINK_SELECTOR = 'a[atm-id="uploadedresume-link"], .has-resume.resume-info .downloadFile',
  RESUME_DELETE_SELECTOR = 'a.deleteFile[aria-label="Delete"], .has-resume.resume-info .deleteFile',
  ARRAY_FIELDSET_SELECTOR = "fieldset.field.field-array.field-array-of-object",
  SELECT_OPTIONS_LOAD_TIMEOUT = 1200,
  SELECT_OPTIONS_POLL_INTERVAL = 50;
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim()
}
function hasHiddenAncestor(element) {
  let current = element;
  for (; current && current !== document.documentElement;) {
    if (current.hidden
      || "true" === current.getAttribute("aria-hidden")
      || current.classList.contains("hidden")
      || current.classList.contains("hide")
      || current.classList.contains("collapse") && !current.classList.contains("show"))
      return true;
    let computedStyle = window.getComputedStyle(current);
    if ("none" === computedStyle.display
      || "hidden" === computedStyle.visibility
      || "collapse" === computedStyle.visibility
      || 0 === Number(computedStyle.opacity || "1"))
      return true;
    current = current.parentElement
  }
  return false
}
function isActuallyVisible(element) {
  if (!(element instanceof HTMLElement) || hasHiddenAncestor(element)) return false;
  if ("function" == typeof element.checkVisibility) {
    let checkVisibility = element.checkVisibility.bind(element),
      isVisible = checkVisibility({
        checkOpacity: true,
        checkVisibilityCSS: true,
        contentVisibilityAuto: true,
        opacityProperty: true,
        visibilityProperty: true
      });
    if (!isVisible) return false
  }
  if ("function" == typeof element.getClientRects) {
    let clientRects = element.getClientRects();
    if (0 === clientRects.length) return false
  }
  return true
}
function readStepFromUrl() {
  let url = new URL(window.location.href),
    stepName = normalizeText(url.searchParams.get("stepname")).toLowerCase(),
    stepIndex = Number(url.searchParams.get("step") || "0");
  return {
    key: stepName || `step-${stepIndex || 0}`,
    index: Number.isFinite(stepIndex) ? stepIndex : 0,
    title: stepName || `step ${stepIndex || 0}`
  }
}
function getCurrentCiscoStep() {
  return readStepFromUrl()
}
function getStepInfo() {
  return readStepFromUrl()
}
function getFormRoot() {
  return document.querySelector(FORM_SELECTOR)
}
function getCiscoRegularFillRules(rules) {
  return rules.filter(rule => rule.type !== _enums.FIELD_TYPE.EDUCATION && rule.type !== _enums.FIELD_TYPE.EMPLOYMENT)
}
function isPersonalInformationStep() {
  let{ index: stepIndex, key: stepKey } = readStepFromUrl();
  return stepIndex <= 1 || "personalinformation" === stepKey
}
function isReviewStep(root = document) {
  let{ key: stepKey } = readStepFromUrl(),
    normalizedStepKey = stepKey.trim().toLowerCase();
  return normalizedStepKey.includes("review")
    || normalizedStepKey.includes("submit")
    || !!root.querySelector(".summary-text, .summary-item, .summary-label, .summary-value")
}
function isLeafFieldContainer(container) {
  if (container.classList.contains("field-object")) return false;
  let hasDirectChildField = Array.from(container.children)
    .some(child => child instanceof HTMLElement
      && child.matches(".form-group.field, fieldset, .col-md-6 .form-group.field, .col-md-12 .form-group.field"));
  if (hasDirectChildField) return false;
  let hasNestedColumnField = Array.from(container.querySelectorAll(":scope .col-md-6 .form-group.field, :scope .col-md-12 .form-group.field"))
    .some(nestedField => nestedField !== container);
  return !hasNestedColumnField
}
function getCleanLabelText(labelElement) {
  if (!labelElement) return "";
  let labelClone = labelElement.cloneNode(true);
  return labelClone.querySelectorAll(".required,[aria-hidden='true']").forEach(node => {
    node.remove()
  }),
    normalizeText(labelClone.textContent)
}
function getCheckboxMarkdownLabel(container) {
  if (!container.querySelector(".checkbox")) return "";
  let column = container.closest(".col-md-6, .col-md-12"),
    sibling = column?.previousElementSibling ?? null;
  for (; sibling;) {
    if (!(sibling instanceof HTMLElement)) {
      sibling = sibling.previousElementSibling;
      continue
    }
    let markdown = sibling.querySelector(".markdown p, .markdown");
    if (markdown) return normalizeText(markdown.textContent);
    let hasFormControl = !!sibling.querySelector("input, textarea, select, .checkbox, .radio");
    if (hasFormControl) break;
    sibling = sibling.previousElementSibling
  }
  return ""
}
function isGenericOptionPrompt(label) {
  let normalizedLabel = normalizeText(label).toLowerCase();
  return "please select an option below:" === normalizedLabel
}
function getPrecedingQuestionText(container) {
  let sibling = container.closest(".col-md-6, .col-md-12")?.previousElementSibling ?? container.previousElementSibling;
  for (; sibling;) {
    if (!(sibling instanceof HTMLElement)) {
      sibling = sibling.previousElementSibling;
      continue
    }
    let hasFormControl = !!sibling.querySelector("input, textarea, select, .checkbox, .radio");
    if (hasFormControl) break;
    let markdown = sibling.querySelector(".markdown p, .markdown"),
      questionText = normalizeText(markdown?.textContent || sibling.textContent);
    if (questionText) {
      let isQuestion = questionText.includes("?");
      if (isQuestion || questionText.length <= 220) return questionText
    }
    sibling = sibling.previousElementSibling
  }
  return ""
}
function isLanguageChangeField(container) {
  let control = container.querySelector("input, textarea, select");
  return control?.id === "languageChange"
}
function getOptionLabel(input) {
  let labelElement = input.id ? document.querySelector(`label[for="${CSS.escape(input.id)}"]`) : null,
    labelText = labelElement?.textContent || input.closest("label")?.textContent || input.parentElement?.textContent || "";
  return normalizeText(labelText.replace(/\*/g, " "))
}
function getFieldLabel(container) {
  let controlLabel = getCleanLabelText(container.querySelector("label.control-label, legend"));
  if (controlLabel) return controlLabel;
  let markdownLabel = getCheckboxMarkdownLabel(container);
  if (markdownLabel) return markdownLabel;
  let optionLabelElement = container.querySelector(".checkbox label, .radio label, label");
  if (!optionLabelElement) return "";
  let labelClone = optionLabelElement.cloneNode(true);
  return labelClone.querySelectorAll("input, .check, .checkmark").forEach(node => {
    node.remove()
  }),
    normalizeText(labelClone.textContent)
}
function getDateFormat(label, input) {
  let normalizedLabel = normalizeText(label).toLowerCase(),
    isMonthYearDate = !!input.id.match(/\.fromTo\.(startDate|endDate)$/i) || !!input.closest("#educationData, #experienceData");
  return isMonthYearDate
    ? "MM/YYYY"
    : "what is the earliest date you could start?" === normalizedLabel
      || normalizedLabel.includes("earliest date you could start")
      ? "YYYY/MM/DD"
      : "MM/DD/YYYY"
}
function getDateDescription(label, input) {
  return`Please format the date as: ${getDateFormat(label, input)}`
}
function isRequiredField(container) {
  let controlLabel = container.querySelector("label.control-label");
  if (controlLabel?.querySelector(".required")) return true;
  let control = container.querySelector("input, textarea, select");
  return control?.required === true || control?.getAttribute("aria-required") === "true"
}
function getOutermostArrayFieldset(element) {
  let arrayFieldset = element.closest(ARRAY_FIELDSET_SELECTOR);
  if (!(arrayFieldset instanceof HTMLElement)) return null;
  let parentArrayFieldset = arrayFieldset.parentElement?.closest(ARRAY_FIELDSET_SELECTOR);
  return parentArrayFieldset instanceof HTMLElement ? parentArrayFieldset : arrayFieldset
}
function getVisibleFieldContainers(root) {
  return Array
    .from(root.querySelectorAll(FIELD_CONTAINER_SELECTOR))
    .filter(container => isActuallyVisible(container))
    .filter(container => !isLanguageChangeField(container))
    .filter(container => isLeafFieldContainer(container))
    .filter(container => {
      let visibleControls = Array.from(container.querySelectorAll("input, textarea, select"))
        .filter(control => "hidden" !== control.type && "file" !== control.type && !control.disabled && isActuallyVisible(control));
      return visibleControls.length > 0
    })
}
function getPrimaryControl(container) {
  let ownControls = Array.from(container.querySelectorAll("input, textarea, select"))
    .filter(control => {
      if ("hidden" === control.type || "file" === control.type || control.disabled || !isActuallyVisible(control)) return false;
      let ownerContainer = control.closest(".form-group.field");
      return ownerContainer === container
    });
  return ownControls[0] ?? null
}
function getSelectOptions(select) {
  return Array
    .from(select.options)
    .map(option => normalizeText(option.textContent))
    .filter(optionText => !isPlaceholderOption(optionText))
    .filter(Boolean)
}
function isPlaceholderOption(optionText) {
  let normalizedText = optionText.toLowerCase();
  return "please select" === normalizedText || "select" === normalizedText
}
function hasOnlyPlaceholderOptions(select) {
  let options = getSelectOptions(select);
  return 0 === options.length || options.every(isPlaceholderOption)
}
function getSelectOptionsSignature(select) {
  return getSelectOptions(select).join("\x01")
}
function createSyntheticEvent(eventType) {
  let eventInit = { bubbles: true, cancelable: true };
  return eventType.startsWith("key") && "function" == typeof KeyboardEvent
    ? new KeyboardEvent(eventType, { ...eventInit, code: "ArrowDown", key: "ArrowDown" })
    : eventType.startsWith("pointer") && "function" == typeof PointerEvent
      ? new PointerEvent(eventType, { ...eventInit, pointerType: "mouse" })
      : "function" == typeof MouseEvent ? new MouseEvent(eventType, eventInit) : new Event(eventType, eventInit)
}
function dispatchSyntheticEvent(element, eventType) {
  try {
    element.dispatchEvent(createSyntheticEvent(eventType))
  } catch {
    element.dispatchEvent(new Event(eventType, { bubbles: true, cancelable: true }))
  }
}
async function ensureSelectOptionsLoaded(select) {
  if (!hasOnlyPlaceholderOptions(select)) return;
  let initialSignature = getSelectOptionsSignature(select);
  try {
    select.focus({ preventScroll: true })
  } catch {
    select.focus()
  }
  for (let eventType of ["pointerdown", "mousedown", "mouseup", "click", "keydown", "keyup"])
    dispatchSyntheticEvent(select, eventType);
  await (0, _observer.waitForCondition)(() => !hasOnlyPlaceholderOptions(select) && getSelectOptionsSignature(select) !== initialSignature, {
    interval: SELECT_OPTIONS_POLL_INTERVAL,
    observeTarget: select,
    timeout: SELECT_OPTIONS_LOAD_TIMEOUT
  }),
    select.blur()
}
async function loadLazySelectOptions(root) {
  let selects = Array.from(root.querySelectorAll("select"));
  for (let select of selects)
    !select.disabled && "hidden" !== select.type && isActuallyVisible(select) && await ensureSelectOptionsLoaded(select)
}
function buildRadioGroupRule(container) {
  let radios = Array.from(container.querySelectorAll('input[type="radio"]'))
    .filter(radio => isActuallyVisible(radio) && radio.closest(".form-group.field") === container);
  if (0 === radios.length) return null;
  let label = getFieldLabel(container);
  if (!label) return null;
  let questionText = isGenericOptionPrompt(label) ? getPrecedingQuestionText(container) : "",
    ruleLabel = questionText || label;
  return {
    label: ruleLabel,
    required: isRequiredField(container),
    type: _enums.FIELD_TYPE.RADIOGROUP,
    options: radios.map(radio => getOptionLabel(radio)).filter(Boolean),
    $label: container.querySelector("label.control-label, legend") || container,
    $input: radios[0],
    $radioParent: container
  }
}
function buildCheckboxRule(container) {
  let checkboxes = Array.from(container.querySelectorAll('input[type="checkbox"]'))
    .filter(checkbox => isActuallyVisible(checkbox) && checkbox.closest(".form-group.field") === container);
  if (0 === checkboxes.length) return null;
  let label = getFieldLabel(container);
  return label
    ? {
      label: label,
      required: isRequiredField(container),
      type: _enums.FIELD_TYPE.CHECKBOX,
      options: 1 === checkboxes.length ? ["Yes", "No"] : checkboxes.map(checkbox => getOptionLabel(checkbox)).filter(Boolean),
      $label: container.querySelector("label.control-label, legend") || container,
      $input: container,
      $checkboxs: checkboxes
    }
    : null
}
function buildCurrentlyWorkHereRule(itemFieldset) {
  let checkbox = itemFieldset.querySelector('.daterangepicker-checkbox input[type="checkbox"][id*="currentlyWorkHere"]');
  if (!checkbox || !isActuallyVisible(checkbox)) return null;
  let label = normalizeText(checkbox.closest(".daterangepicker-checkbox")?.textContent
    || checkbox.getAttribute("aria-label")
    || "I currently work here");
  return label
    ? {
      label: label,
      required: false,
      type: _enums.FIELD_TYPE.CHECKBOX,
      options: ["Yes", "No"],
      $label: checkbox.closest(".daterangepicker-checkbox") || checkbox,
      $input: checkbox,
      $checkboxs: [checkbox]
    }
    : null
}
function buildSelectRule(container) {
  let control = getPrimaryControl(container),
    select = control instanceof HTMLSelectElement ? control : null;
  if (!select || !isActuallyVisible(select)) return null;
  let label = getFieldLabel(container);
  return label
    ? {
      label: label,
      required: isRequiredField(container),
      type: _enums.FIELD_TYPE.SELECT,
      options: getSelectOptions(select),
      $label: container.querySelector("label.control-label, legend") || container,
      $input: select
    }
    : null
}
function buildInputRule(container) {
  let description;
  let control = getPrimaryControl(container),
    textarea = control instanceof HTMLTextAreaElement ? control : null;
  if (textarea && isActuallyVisible(textarea)) {
    let textareaLabel = getFieldLabel(container);
    return textareaLabel
      ? {
        label: textareaLabel,
        required: isRequiredField(container),
        type: _enums.FIELD_TYPE.TEXT,
        $label: container.querySelector("label.control-label, legend") || container,
        $input: textarea
      }
      : null
  }
  let input = control instanceof HTMLInputElement
    && "hidden" !== control.type
    && "radio" !== control.type
    && "checkbox" !== control.type
    ? control
    : null;
  if (!input || !isActuallyVisible(input)) return null;
  let label = getFieldLabel(container);
  if (!label) return null;
  let fieldType = _enums.FIELD_TYPE.TEXT,
    isTypeahead = "combobox" === input.getAttribute("role")
      || "asyncTypeahead" === input.getAttribute("data-attribute")
      || !!input.closest(".async-typeahead-v3"),
    isDateInput = "date" === input.type
      || !!input.closest(".react-datepicker-wrapper")
      || !!input.id.match(/\.fromTo\.(startDate|endDate)$/i);
  return input.id.match(/\.fromTo\.(startDate|endDate)$/i) || input.closest("#educationData, #experienceData"),
    isDateInput
      ? (fieldType = _enums.FIELD_TYPE.DATE,
        description = getDateDescription(label, input))
      : (isTypeahead || "search" === input.type || "address-level2" === input.getAttribute("autocomplete"))
        && (fieldType = _enums.FIELD_TYPE.SEARCH),
    {
      label: label,
      required: isRequiredField(container),
      type: fieldType,
      description: description,
      $label: container.querySelector("label.control-label, legend") || container,
      $input: input
    }
}
function getArrayContainer(fieldType) {
  let containerId = fieldType === _enums.FIELD_TYPE.EDUCATION ? "educationData" : "experienceData";
  return getFormRoot()?.querySelector(`fieldset#${containerId}`) ?? null
}
function getCompositeFieldType(fieldset) {
  return "educationData" === fieldset.id
    ? _enums.FIELD_TYPE.EDUCATION
    : "experienceData" === fieldset.id ? _enums.FIELD_TYPE.EMPLOYMENT : null
}
function getCompositeItemFieldsets(arrayContainer) {
  return Array.from(arrayContainer.querySelectorAll(":scope > .row.array-item-list fieldset[id]"))
    .filter(fieldset => {
      let escapedContainerId = arrayContainer.id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return RegExp(`^${escapedContainerId}\\[\\d+\\]$`).test(fieldset.id)
    })
}
function getFirstCompositeItemFieldset(arrayContainer) {
  return getCompositeItemFieldsets(arrayContainer)[0] ?? null
}
function extractItemRules(itemFieldset) {
  let containers = getVisibleFieldContainers(itemFieldset),
    rules = [];
  for (let container of containers) {
    let rule = buildRadioGroupRule(container)
      || buildCheckboxRule(container)
      || buildSelectRule(container)
      || buildInputRule(container);
    rule?.label && rules.push(rule)
  }
  let currentlyWorkHereRule = buildCurrentlyWorkHereRule(itemFieldset);
  return currentlyWorkHereRule
    && !rules.some(existingRule => existingRule.type === _enums.FIELD_TYPE.CHECKBOX && existingRule.label === currentlyWorkHereRule.label)
    && rules.push(currentlyWorkHereRule),
    rules
}
function buildCompositeRule(arrayContainer, fieldType) {
  let firstItemFieldset = getFirstCompositeItemFieldset(arrayContainer);
  if (!firstItemFieldset) return null;
  let children = extractItemRules(firstItemFieldset);
  if (0 === children.length) return null;
  let addButton = arrayContainer.querySelector(".more-actions .array-button-add") ?? undefined;
  return {
    label: fieldType === _enums.FIELD_TYPE.EDUCATION ? "Education" : "Employment",
    required: true,
    type: fieldType,
    $input: addButton,
    children: children,
    options: children.map(child => ({
      label: child.label,
      type: child.type,
      ...Array.isArray(child.options) && child.options.length > 0 ? { options: child.options } : {}
    }))
  }
}
async function getCompositeRules(fieldType) {
  let arrayContainer = getArrayContainer(fieldType);
  if (!arrayContainer) return [];
  await loadLazySelectOptions(arrayContainer);
  let compositeRules = [];
  for (let itemFieldset of getCompositeItemFieldsets(arrayContainer)) {
    let children = extractItemRules(itemFieldset);
    0 !== children.length
      && compositeRules.push({
        label: fieldType === _enums.FIELD_TYPE.EDUCATION ? "Education" : "Employment",
        required: true,
        type: fieldType,
        $input: arrayContainer.querySelector(".more-actions .array-button-add") ?? undefined,
        children: children,
        options: children.map(child => ({
          label: child.label,
          type: child.type,
          ...Array.isArray(child.options) && child.options.length > 0 ? { options: child.options } : {}
        }))
      })
  }
  return compositeRules
}
async function extractRules() {
  let formRoot = getFormRoot();
  if (!formRoot || isReviewStep(formRoot)) return [];
  await loadLazySelectOptions(formRoot);
  let rules = [],
    seenRuleKeys = new Set,
    topLevelArrayFieldsets = Array.from(formRoot.querySelectorAll(ARRAY_FIELDSET_SELECTOR))
      .filter(fieldset => !fieldset.closest(`${ARRAY_FIELDSET_SELECTOR} ${ARRAY_FIELDSET_SELECTOR}`));
  for (let arrayFieldset of topLevelArrayFieldsets) {
    let compositeType = getCompositeFieldType(arrayFieldset);
    if (!compositeType) continue;
    let compositeRule = buildCompositeRule(arrayFieldset, compositeType);
    compositeRule && rules.push(compositeRule)
  }
  for (let container of getVisibleFieldContainers(formRoot)) {
    let outerArrayFieldset = getOutermostArrayFieldset(container);
    if (outerArrayFieldset) {
      let outerCompositeType = getCompositeFieldType(outerArrayFieldset);
      if (outerCompositeType) continue;
      let firstItemFieldset = getFirstCompositeItemFieldset(outerArrayFieldset);
      if (!firstItemFieldset || !firstItemFieldset.contains(container)) continue
    }
    let rule = buildRadioGroupRule(container)
      || buildCheckboxRule(container)
      || buildSelectRule(container)
      || buildInputRule(container);
    if (!rule?.label) continue;
    let ruleKey = `${rule.type}:${rule.label}`;
    seenRuleKeys.has(ruleKey) || (seenRuleKeys.add(ruleKey), rules.push(rule))
  }
  return rules
}
function getFieldSnapshot(container) {
  let label = getFieldLabel(container);
  if (!label) return null;
  let control = getPrimaryControl(container),
    select = control instanceof HTMLSelectElement ? control : null;
  if (select && isActuallyVisible(select)) {
    let selectedText = select.selectedOptions?.[0]?.textContent?.trim() || "";
    return {
      label: label,
      type: _enums.FIELD_TYPE.SELECT,
      value: selectedText || select.value,
      text: selectedText
    }
  }
  let radios = Array.from(container.querySelectorAll('input[type="radio"]'))
    .filter(radio => isActuallyVisible(radio) && radio.closest(".form-group.field") === container);
  if (radios.length > 0) {
    let questionText = isGenericOptionPrompt(label) ? getPrecedingQuestionText(container) : "",
      radioLabel = questionText || label,
      checkedRadio = radios.find(candidate => candidate.checked);
    return {
      label: radioLabel,
      type: _enums.FIELD_TYPE.RADIOGROUP,
      value: checkedRadio?.value || "",
      text: checkedRadio ? getOptionLabel(checkedRadio) : ""
    }
  }
  let checkboxes = Array.from(container.querySelectorAll('input[type="checkbox"]'))
    .filter(checkbox => isActuallyVisible(checkbox) && checkbox.closest(".form-group.field") === container);
  if (checkboxes.length > 0)
    return {
      label: label,
      type: _enums.FIELD_TYPE.CHECKBOX,
      value: 1 === checkboxes.length
        ? checkboxes[0].checked ? "Yes" : "No"
        : checkboxes.filter(checkedCheckbox => checkedCheckbox.checked)
          .map(checkedBox => getOptionLabel(checkedBox))
    };
  let textarea = control instanceof HTMLTextAreaElement ? control : null;
  if (textarea && isActuallyVisible(textarea)) return { label: label, type: _enums.FIELD_TYPE.TEXT, value: textarea.value };
  let input = control instanceof HTMLInputElement
    && "hidden" !== control.type
    && "radio" !== control.type
    && "checkbox" !== control.type
    ? control
    : null;
  return input && isActuallyVisible(input)
    ? {
      label: label,
      type: input.closest(".react-datepicker-wrapper") || input.id.match(/\.fromTo\.(startDate|endDate)$/i)
        ? _enums.FIELD_TYPE.DATE
        : "combobox" === input.getAttribute("role")
          || "asyncTypeahead" === input.getAttribute("data-attribute")
          || input.closest(".async-typeahead-v3")
          ? _enums.FIELD_TYPE.SEARCH
          : _enums.FIELD_TYPE.TEXT,
      value: input.value
    }
    : null
}
function toLabelValueMap(fieldSnapshots) {
  let valuesByLabel = {};
  for (let fieldSnapshot of fieldSnapshots)
    fieldSnapshot?.label
      && undefined !== fieldSnapshot.value
      && (valuesByLabel[fieldSnapshot.label] = fieldSnapshot.value);
  return valuesByLabel
}
function getCompositeSnapshot(fieldType) {
  let arrayContainer = getArrayContainer(fieldType);
  return arrayContainer
    ? getCompositeItemFieldsets(arrayContainer)
      .map(itemFieldset => {
        let fieldSnapshots = getVisibleFieldContainers(itemFieldset).map(container => getFieldSnapshot(container)).filter(Boolean),
          currentlyWorkHereRule = buildCurrentlyWorkHereRule(itemFieldset);
        if (currentlyWorkHereRule) {
          let currentlyWorkHereCheckbox = currentlyWorkHereRule.$checkboxs?.[0];
          fieldSnapshots.push({
            label: currentlyWorkHereRule.label,
            type: _enums.FIELD_TYPE.CHECKBOX,
            value: currentlyWorkHereCheckbox?.checked ? "Yes" : "No"
          })
        }
        return toLabelValueMap(fieldSnapshots)
      })
      .filter(itemSnapshot => Object.keys(itemSnapshot).length > 0)
    : []
}
function getAdditionalFormSnapshotData() {
  return {
    education: getCompositeSnapshot(_enums.FIELD_TYPE.EDUCATION),
    employment: getCompositeSnapshot(_enums.FIELD_TYPE.EMPLOYMENT)
  }
}
function getFormSnapshot() {
  let formRoot = getFormRoot(), snapshot = {};
  if (!formRoot) return snapshot;
  let regularContainers = getVisibleFieldContainers(formRoot)
    .filter(container => {
      let outerArrayFieldset = getOutermostArrayFieldset(container);
      if (!outerArrayFieldset) return true;
      let compositeType = getCompositeFieldType(outerArrayFieldset);
      if (compositeType) return false;
      let firstItemFieldset = getFirstCompositeItemFieldset(outerArrayFieldset);
      return !!firstItemFieldset && firstItemFieldset.contains(container)
    });
  for (let fieldContainer of regularContainers) {
    let fieldSnapshot = getFieldSnapshot(fieldContainer);
    fieldSnapshot?.label && (snapshot[fieldSnapshot.label] = fieldSnapshot.value)
  }
  if (isPersonalInformationStep()) {
    let uploadedResumeLink = document.querySelector(RESUME_UPLOADED_LINK_SELECTOR);
    uploadedResumeLink && (snapshot["Resume/CV"] = normalizeText(uploadedResumeLink.textContent))
  }
  let continueButton = formRoot.querySelector(CONTINUE_BUTTON_SELECTOR);
  return continueButton
    && (snapshot.__buttonText = normalizeText(continueButton.textContent) || normalizeText(continueButton.getAttribute("value"))),
    snapshot.__step = getStepInfo().index,
    snapshot.__stepname = getStepInfo().key,
    snapshot
}
