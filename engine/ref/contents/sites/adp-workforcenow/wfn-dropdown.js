var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isAdpWfnDropdown", () => isAdpWfnDropdown),
  parcelHelpers.export(exports, "getAdpWfnDropdownLabel", () => getAdpWfnDropdownLabel),
  parcelHelpers.export(exports, "resolveAdpWfnDropdown", () => resolveAdpWfnDropdown),
  parcelHelpers.export(
    exports,
    "getAdpWfnDropdownOptionLabels",
    () => getAdpWfnDropdownOptionLabels
  ),
  parcelHelpers.export(exports, "readAdpWfnDropdownDisplay", () => readAdpWfnDropdownDisplay),
  parcelHelpers.export(
    exports,
    "getAdpWfnDropdownOptionElements",
    () => getAdpWfnDropdownOptionElements
  ),
  parcelHelpers.export(exports, "fillAdpWfnDropdown", () => fillAdpWfnDropdown);
var _choiceMatch = require("~contents/methods/choice-match"),
  _adpWorkforcenowJson = require("~remote-rules/sites/adp-workforcenow.json"),
  _adpWorkforcenowJsonDefault = parcelHelpers.interopDefault(_adpWorkforcenowJson),
  _delay = require("~utils/delay");
let listboxesByHost = new WeakMap;
function isAdpWfnDropdown(element) {
  return element?.tagName === "WFN-DROPDOWN-LIST"
}
function getAdpWfnDropdownLabel(dropdown, labelElement) {
  let labelText = (labelElement.textContent || "").replace(/\*+/g, "").replace(/\s+/g, " ").trim(),
    hostLabelText = dropdown.getAttribute("label-text")?.trim() || "";
  return hostLabelText
    && (0, _choiceMatch.normalizeChoiceText)(labelText) === (0, _choiceMatch.normalizeChoiceText)(`${hostLabelText} is required`)
    ? hostLabelText
    : labelText
}
function resolveAdpWfnDropdown(field, labelElement) {
  let dropdowns = Array.from(field.querySelectorAll("wfn-dropdown-list"))
      .filter(candidate => candidate.closest(".mdf-validated-field") === field),
    labelFor = labelElement.getAttribute("for"),
    matches = dropdowns.filter(dropdown => {
      if (labelFor) return dropdown.id === labelFor;
      let labelledByIds = (dropdown.getAttribute("aria-labelledby") || "").split(/\s+/);
      return !!(labelElement.id && labelledByIds.includes(labelElement.id))
        || !labelledByIds.filter(Boolean).length
          && (0, _choiceMatch.normalizeChoiceText)(dropdown.getAttribute("label-text")) === (0, _choiceMatch.normalizeChoiceText)(getAdpWfnDropdownLabel(dropdown, labelElement))
    });
  return 1 === matches.length ? matches[0] : null
}
function getDropdownParts(element) {
  if (!isAdpWfnDropdown(element) || !element.isConnected) return null;
  let selects = element.shadowRoot?.querySelectorAll("sdf-select-simple");
  if (selects?.length !== 1) return null;
  let select = selects[0], root = select.shadowRoot;
  if (!root) return null;
  let triggers = root.querySelectorAll('.trigger-button[aria-expanded], [role="button"][aria-expanded]');
  if (1 !== triggers.length) return null;
  let listboxes = listboxesByHost.get(element) || new Set;
  for (let listbox of root.querySelectorAll('[role="listbox"]')) listboxes.add(listbox);
  return listboxesByHost.set(element, listboxes),
    { host: element, select: select, root: root, trigger: triggers[0] }
}
function getOptionText(optionElement) {
  return (optionElement.getAttribute("aria-label") || optionElement.textContent || "").trim()
}
function toTrimmedString(value) {
  return "string" == typeof value || "number" == typeof value ? String(value).trim() : ""
}
function readFieldValue(value, valueField) {
  if (value && "object" == typeof value) {
    let record = value;
    return toTrimmedString(record[valueField]) || toTrimmedString(record.value)
  }
  return toTrimmedString(value)
}
function getDropdownOptions(parts) {
  let valueField = parts.host.getAttribute("value-field") || "id",
    textField = parts.host.getAttribute("text-field") || "name",
    items = Array.isArray(parts.host.data) ? parts.host.data : Array.isArray(parts.select.items) ? parts.select.items : null;
  return items
    ? items.flatMap(item => {
      if (!item || "object" != typeof item) return [];
      let record = item,
        itemValue = toTrimmedString(record[valueField]) || toTrimmedString(record.value),
        itemLabel = toTrimmedString(record[textField]) || toTrimmedString(record.label);
      return itemValue && itemLabel ? [{ value: itemValue, label: itemLabel, disabled: true === record.disabled }] : []
    })
    : [...listboxesByHost.get(parts.host) || []].flatMap(listbox => Array
      .from(listbox.querySelectorAll('[role="option"], sdf-select-item'))
      .map(optionElement => ({
        value: optionElement.getAttribute("value")?.trim() || "",
        label: getOptionText(optionElement),
        disabled: !isElementEnabled(optionElement)
      }))
      .filter(option => !!(option.value && option.label)))
}
function getAdpWfnDropdownOptionLabels(element) {
  let parts = getDropdownParts(element);
  return parts ? getDropdownOptions(parts).filter(option => !option.disabled).map(enabledOption => enabledOption.label) : []
}
function getComposedParent(node) {
  return node.parentElement || node.getRootNode().host || null
}
function isElementEnabled(element) {
  if (!element.isConnected) return false;
  for (let ancestor = element; ancestor; ancestor = getComposedParent(ancestor))
    if (true === ancestor.disabled
      || ancestor.hasAttribute("disabled")
      || "true" === ancestor.getAttribute("aria-disabled")
      || "disabled" === ancestor.getAttribute("state"))
      return false;
  return true
}
function isElementVisible(element) {
  if (!element.isConnected || !element.getClientRects().length) return false;
  for (let ancestor = element; ancestor; ancestor = getComposedParent(ancestor)) {
    let style = getComputedStyle(ancestor);
    if (ancestor.hidden
      || "true" === ancestor.getAttribute("aria-hidden")
      || "none" === style.display
      || "hidden" === style.visibility)
      return false
  }
  return true
}
function isDropdownUsable(parts) {
  return [parts.host, parts.select, parts.trigger].every(isElementEnabled)
    && parts.trigger.validity?.valid !== false
    && parts.host.shadowRoot?.contains(parts.select) === true
    && parts.select.shadowRoot === parts.root
    && parts.root.contains(parts.trigger)
}
function isDropdownValid(parts) {
  return isDropdownUsable(parts)
    && [parts.host, parts.select, parts.trigger].every(element => "true" !== element.getAttribute("aria-invalid"))
    && "false" !== parts.host.getAttribute("is-valid")
    && !parts.host.getAttribute("validation-message")?.trim()
    && !parts.root.querySelector("#errorMessage")?.textContent?.trim()
}
function isRequiredErrorState(parts, errorState) {
  let field = parts.host.closest(".mdf-validated-field"),
    labels = field?.querySelectorAll(errorState.labelSelector);
  if (labels?.length !== 1
    || !(labels[0] instanceof HTMLLabelElement)
    || resolveAdpWfnDropdown(field, labels[0]) !== parts.host) return false;
  let hostLabelText = parts.host.getAttribute("label-text")?.trim(),
    labelText = labels[0].textContent?.replace(/\*+/g, "").trim();
  return !!hostLabelText
    && (0, _choiceMatch.normalizeChoiceText)(labelText) === (0, _choiceMatch.normalizeChoiceText)(`${hostLabelText} is required`)
    && parts.host.hasAttribute("required")
    && "false" !== parts.host.getAttribute("required")
    && "error" === parts.host.getAttribute("state")
    && "false" === parts.host.getAttribute("is-valid")
    && "is required" === (0, _choiceMatch.normalizeChoiceText)(parts.host.getAttribute("validation-message"))
    && [parts.host, parts.select, parts.trigger].every(element => {
      let isInvalid = "true" === element.getAttribute("aria-invalid");
      return (!isInvalid || !!errorState.invalid.get(element)) && (isInvalid || errorState.invalid.set(element, false), true)
    })
    && !parts.root.querySelector("#errorMessage")?.textContent?.trim()
}
function isDropdownEmpty(parts) {
  let valueField = parts.host.getAttribute("value-field") || "id",
    selectedLabel = parts.trigger.querySelector("#selected-label, .selected-label"),
    hasSelectedOption = [...listboxesByHost.get(parts.host) || []].some(listbox => listbox.isConnected
      && Array.from(listbox.querySelectorAll('[aria-selected="true"]'))
        .some(optionElement => !!optionElement.getAttribute("value")?.trim()));
  return !selectedLabel?.textContent?.trim()
    && !hasSelectedOption
    && !readFieldValue(parts.host.value, valueField)
    && !readFieldValue(parts.select.selectedValue, valueField)
    && !readFieldValue(parts.select.value, valueField)
}
function trackRequiredErrorRecovery(parts, errorState) {
  let field = parts.host.closest(".mdf-validated-field"),
    labels = field?.querySelectorAll(errorState.labelSelector);
  if (labels?.length !== 1
    || !(labels[0] instanceof HTMLLabelElement)
    || resolveAdpWfnDropdown(field, labels[0]) !== parts.host
    || parts.host.getAttribute("label-text")?.trim() !== errorState.label
    || parts.root.querySelector("#errorMessage")?.textContent?.trim())
    return false;
  let stateAttr = parts.host.getAttribute("state"),
    isValidAttr = parts.host.getAttribute("is-valid"),
    validationMessage = (0, _choiceMatch.normalizeChoiceText)(parts.host.getAttribute("validation-message")),
    labelText = (0, _choiceMatch.normalizeChoiceText)(labels[0].textContent?.replace(/\*+/g, "")),
    checks = [
      ["state", "error" === stateAttr, !stateAttr || "normal" === stateAttr],
      ["validity", "false" === isValidAttr, !isValidAttr || "true" === isValidAttr],
      ["message", "is required" === validationMessage, !validationMessage],
      [
        "label",
        labelText === (0, _choiceMatch.normalizeChoiceText)(`${errorState.label} is required`),
        labelText === (0, _choiceMatch.normalizeChoiceText)(errorState.label)
      ]
    ];
  for (let[checkName, isStillError, isCleared]of checks)
    if (isStillError) {
      if (!errorState.remaining.has(checkName)) return false
    } else {
      if (!isCleared) return false;
      errorState.remaining.delete(checkName)
    }
  return [parts.host, parts.select, parts.trigger].every(element => {
    let isInvalid = "true" === element.getAttribute("aria-invalid");
    return (!isInvalid || !!errorState.invalid.get(element)) && (isInvalid || errorState.invalid.set(element, false), true)
  })
}
function captureRequiredErrorState(parts, labelSelector = _adpWorkforcenowJsonDefault.default.selectorTables.MDF_LABEL_CSS[0]) {
  let errorState = {
    label: parts.host.getAttribute("label-text")?.trim() || "",
    labelSelector: labelSelector,
    remaining: new Set(["state", "validity", "message", "label"]),
    invalid: new Map([parts.host, parts.select, parts.trigger].map(element => [element, "true" === element.getAttribute("aria-invalid")]))
  };
  return isDropdownUsable(parts) && isDropdownEmpty(parts) && isRequiredErrorState(parts, errorState) ? errorState : null
}
function canInteractWithDropdown(parts, errorState) {
  return isDropdownValid(parts)
    || !!(errorState && isDropdownUsable(parts) && isDropdownEmpty(parts) && isRequiredErrorState(parts, errorState))
}
function getVisibleListboxes(parts) {
  let listboxes = new Set(listboxesByHost.get(parts.host));
  for (let owner of [parts.trigger, ...parts.root.querySelectorAll("[aria-controls], [aria-owns]")])
    for (let attributeName of ["aria-controls", "aria-owns"])
      for (let listboxId of (owner.getAttribute(attributeName) || "").split(/\s+/).filter(Boolean)) {
        if (parts.root.getElementById(listboxId) || [...listboxes].some(knownListbox => knownListbox.id === listboxId)) continue;
        let matches = Array.from(document.querySelectorAll('[role="listbox"]')).filter(listbox => listbox.id === listboxId);
        1 === matches.length && listboxes.add(matches[0])
      }
  return listboxesByHost.set(parts.host, listboxes),
    [...listboxes].filter(isElementVisible)
}
function findUniqueOption(options, target) {
  let normalizedTarget = (0, _choiceMatch.normalizeChoiceText)(target);
  if (!normalizedTarget) return null;
  let matches = options.filter(option => [option.label, option.value, option.label.replace(/^[A-Z]{2}\s*[-\u2013]\s*/, "")].some(text => (0, _choiceMatch.normalizeChoiceText)(text) === normalizedTarget));
  if (1 !== matches.length) return null;
  let match = matches[0];
  return match.disabled
    || 1 !== options.filter(sameValueOption => (0, _choiceMatch.normalizeChoiceText)(sameValueOption.value) === (0, _choiceMatch.normalizeChoiceText)(match.value)).length
    || 1 !== options.filter(sameLabelOption => (0, _choiceMatch.normalizeChoiceText)(sameLabelOption.label) === (0, _choiceMatch.normalizeChoiceText)(match.label)).length
    ? null
    : match
}
function readCommittedOption(parts) {
  let valueField = parts.host.getAttribute("value-field") || "id",
    selectedElements = [
      ...new Set([...listboxesByHost.get(parts.host) || []].flatMap(listbox => listbox.isConnected ? Array.from(listbox.querySelectorAll('[aria-selected="true"]')) : []))
    ];
  if (1 !== selectedElements.length || !isElementEnabled(selectedElements[0])) return null;
  let selectedValue = selectedElements[0].getAttribute("value")?.trim() || "",
    selectedOption = findUniqueOption(getDropdownOptions(parts), selectedValue);
  if (!selectedOption
    || (0, _choiceMatch.normalizeChoiceText)(getOptionText(selectedElements[0])) !== (0, _choiceMatch.normalizeChoiceText)(selectedOption.label))
    return null;
  let selectedLabels = Array.from(parts.trigger.querySelectorAll('.selected-label, #selected-label, [part="selected-label"]'))
    .filter(labelNode => !!labelNode.textContent?.trim());
  if (1 !== selectedLabels.length
    || (0, _choiceMatch.normalizeChoiceText)(selectedLabels[0].textContent) !== (0, _choiceMatch.normalizeChoiceText)(selectedOption.label))
    return null;
  let valueSources = [[parts.host, "value"], [parts.select, "value"], [parts.select, "selectedValue"]];
  for (let[source, property]of valueSources)
    if (property in source && readFieldValue(source[property], valueField) !== selectedOption.value) return null;
  return selectedOption
}
function readAdpWfnDropdownDisplay(element) {
  let parts = getDropdownParts(element);
  return parts && readCommittedOption(parts)?.label || ""
}
function closeDropdown(parts) {
  "true" === parts.trigger.getAttribute("aria-expanded")
    && parts.trigger.dispatchEvent(new KeyboardEvent(
      "keydown",
      { key: "Escape", code: "Escape", bubbles: true, composed: true, cancelable: true }
    ))
}
async function openDropdown(parts, errorState = null) {
  if (!canInteractWithDropdown(parts, errorState)) return null;
  "true" !== parts.trigger.getAttribute("aria-expanded") && parts.trigger.click();
  let deadline = Date.now() + 1200;
  for (;;) {
    if (!canInteractWithDropdown(parts, errorState)) return null;
    let visibleListboxes = getVisibleListboxes(parts);
    if (visibleListboxes.length > 1) return null;
    if (1 === visibleListboxes.length && "true" === parts.trigger.getAttribute("aria-expanded")) return visibleListboxes[0];
    if (Date.now() >= deadline) return null;
    await (0, _delay.delay)(50)
  }
}
async function getAdpWfnDropdownOptionElements(element, shouldClose = true) {
  let parts = getDropdownParts(element);
  if (!parts) return [];
  try {
    let listbox = await openDropdown(parts, captureRequiredErrorState(parts));
    return listbox
      ? Array.from(listbox.querySelectorAll('[role="option"], sdf-select-item'))
        .filter(optionElement => !!getOptionText(optionElement))
      : []
  } finally {
    shouldClose && closeDropdown(parts)
  }
}
async function fillAdpWfnDropdown(element, value, labelSelector = _adpWorkforcenowJsonDefault.default.selectorTables.MDF_LABEL_CSS[0], canCommit) {
  let parts = getDropdownParts(element);
  if (!parts || !isDropdownUsable(parts)) return false;
  let errorState = captureRequiredErrorState(parts, labelSelector);
  if (!isDropdownValid(parts) && !errorState) return false;
  let targetOption = findUniqueOption(getDropdownOptions(parts), value);
  if (!targetOption) return false;
  if (readCommittedOption(parts)?.value === targetOption.value) return true;
  try {
    let listbox = await openDropdown(parts, errorState);
    if (!listbox) return false;
    let optionElements = Array.from(listbox.querySelectorAll('[role="option"], sdf-select-item'))
      .filter(optionElement => optionElement.getAttribute("value") === targetOption.value
        && (0, _choiceMatch.normalizeChoiceText)(getOptionText(optionElement)) === (0, _choiceMatch.normalizeChoiceText)(targetOption.label));
    if (1 !== optionElements.length
      || !isElementVisible(optionElements[0])
      || !isElementEnabled(optionElements[0])
      || !canInteractWithDropdown(parts, errorState)
      || canCommit && !canCommit(element)) return false;
    optionElements[0].click();
    let deadline = Date.now() + 1200, committedAt = 0, hasSettled = false;
    for (;;) {
      if (!isDropdownUsable(parts)
        || optionElements[0].isConnected && !isElementEnabled(optionElements[0])
        || errorState && !trackRequiredErrorRecovery(parts, errorState)) return false;
      if (!isDropdownValid(parts) || errorState && errorState.remaining.size > 0) {
        if (hasSettled || !errorState || Date.now() >= deadline) return false;
        await (0, _delay.delay)(50);
        continue
      }
      hasSettled = true;
      let isCommitted = readCommittedOption(parts)?.value === targetOption.value;
      if (isCommitted) {
        if (committedAt ||= Date.now(), Date.now() - committedAt >= 300) return true
      } else if (committedAt) return false;
      if (Date.now() >= deadline) return false;
      await (0, _delay.delay)(50)
    }
  } finally {
    closeDropdown(parts)
  }
}
