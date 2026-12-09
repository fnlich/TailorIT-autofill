import { normalizeChoiceText } from "../../fill/methods/choice-match";
import adpWorkforcenowJson from "../../constants/site-rules/adp-workforcenow.json";
import { delay } from "../../utils/delay";
const listboxesByHost = new WeakMap();
export function isAdpWfnDropdown(element) {
  return element?.tagName === "WFN-DROPDOWN-LIST";
}
export function getAdpWfnDropdownLabel(dropdown, labelElement) {
  const labelText = (labelElement.textContent || "").replace(/\*+/g, "").replace(/\s+/g, " ").trim();
  const hostLabelText = dropdown.getAttribute("label-text")?.trim() || "";
  return hostLabelText && normalizeChoiceText(labelText) === normalizeChoiceText(`${hostLabelText} is required`) ? hostLabelText : labelText;
}
export function resolveAdpWfnDropdown(field, labelElement) {
  const dropdowns = Array.from(field.querySelectorAll("wfn-dropdown-list")).filter(candidate => candidate.closest(".mdf-validated-field") === field);
  const labelFor = labelElement.getAttribute("for");
  const matches = dropdowns.filter(dropdown => {
    if (labelFor) return dropdown.id === labelFor;
    const labelledByIds = (dropdown.getAttribute("aria-labelledby") || "").split(/\s+/);
    return !!(labelElement.id && labelledByIds.includes(labelElement.id)) || !labelledByIds.filter(Boolean).length && normalizeChoiceText(dropdown.getAttribute("label-text")) === normalizeChoiceText(getAdpWfnDropdownLabel(dropdown, labelElement));
  });
  return matches.length === 1 ? matches[0] : null;
}
function getDropdownParts(element) {
  if (!isAdpWfnDropdown(element) || !element.isConnected) return null;
  const selects = element.shadowRoot?.querySelectorAll("sdf-select-simple");
  if (selects?.length !== 1) return null;
  const select = selects[0];
  const root = select.shadowRoot;
  if (!root) return null;
  const triggers = root.querySelectorAll('.trigger-button[aria-expanded], [role="button"][aria-expanded]');
  if (triggers.length !== 1) return null;
  const listboxes = listboxesByHost.get(element) || new Set();
  for (const listbox of root.querySelectorAll('[role="listbox"]')) listboxes.add(listbox);
  listboxesByHost.set(element, listboxes);
  return {
    host: element,
    select,
    root,
    trigger: triggers[0]
  };
}
function getOptionText(optionElement) {
  return (optionElement.getAttribute("aria-label") || optionElement.textContent || "").trim();
}
function toTrimmedString(value) {
  return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
}
function readFieldValue(value, valueField) {
  if (value && typeof value === "object") {
    const record = value;
    return toTrimmedString(record[valueField]) || toTrimmedString(record.value);
  }
  return toTrimmedString(value);
}
function getDropdownOptions(parts) {
  const valueField = parts.host.getAttribute("value-field") || "id";
  const textField = parts.host.getAttribute("text-field") || "name";
  const items = Array.isArray(parts.host.data) ? parts.host.data : Array.isArray(parts.select.items) ? parts.select.items : null;
  return items ? items.flatMap(item => {
    if (!item || typeof item !== "object") return [];
    const record = item;
    const itemValue = toTrimmedString(record[valueField]) || toTrimmedString(record.value);
    const itemLabel = toTrimmedString(record[textField]) || toTrimmedString(record.label);
    return itemValue && itemLabel ? [{
      value: itemValue,
      label: itemLabel,
      disabled: record.disabled === true
    }] : [];
  }) : [...(listboxesByHost.get(parts.host) || [])].flatMap(listbox => Array.from(listbox.querySelectorAll('[role="option"], sdf-select-item')).map(optionElement => ({
    value: optionElement.getAttribute("value")?.trim() || "",
    label: getOptionText(optionElement),
    disabled: !isElementEnabled(optionElement)
  })).filter(option => !!(option.value && option.label)));
}
export function getAdpWfnDropdownOptionLabels(element) {
  const parts = getDropdownParts(element);
  return parts ? getDropdownOptions(parts).filter(option => !option.disabled).map(enabledOption => enabledOption.label) : [];
}
function getComposedParent(node) {
  return node.parentElement || node.getRootNode().host || null;
}
function isElementEnabled(element) {
  if (!element.isConnected) return false;
  for (let ancestor = element; ancestor; ancestor = getComposedParent(ancestor)) if (ancestor.disabled === true || ancestor.hasAttribute("disabled") || ancestor.getAttribute("aria-disabled") === "true" || ancestor.getAttribute("state") === "disabled") return false;
  return true;
}
function isElementVisible(element) {
  if (!element.isConnected || !element.getClientRects().length) return false;
  for (let ancestor = element; ancestor; ancestor = getComposedParent(ancestor)) {
    const style = getComputedStyle(ancestor);
    if (ancestor.hidden || ancestor.getAttribute("aria-hidden") === "true" || style.display === "none" || style.visibility === "hidden") return false;
  }
  return true;
}
function isDropdownUsable(parts) {
  return [parts.host, parts.select, parts.trigger].every(isElementEnabled) && parts.trigger.validity?.valid !== false && parts.host.shadowRoot?.contains(parts.select) === true && parts.select.shadowRoot === parts.root && parts.root.contains(parts.trigger);
}
function isDropdownValid(parts) {
  return isDropdownUsable(parts) && [parts.host, parts.select, parts.trigger].every(element => element.getAttribute("aria-invalid") !== "true") && parts.host.getAttribute("is-valid") !== "false" && !parts.host.getAttribute("validation-message")?.trim() && !parts.root.querySelector("#errorMessage")?.textContent?.trim();
}
function isRequiredErrorState(parts, errorState) {
  const field = parts.host.closest(".mdf-validated-field");
  const labels = field?.querySelectorAll(errorState.labelSelector);
  if (labels?.length !== 1 || !(labels[0] instanceof HTMLLabelElement) || resolveAdpWfnDropdown(field, labels[0]) !== parts.host) return false;
  const hostLabelText = parts.host.getAttribute("label-text")?.trim();
  const labelText = labels[0].textContent?.replace(/\*+/g, "").trim();
  return !!hostLabelText && normalizeChoiceText(labelText) === normalizeChoiceText(`${hostLabelText} is required`) && parts.host.hasAttribute("required") && parts.host.getAttribute("required") !== "false" && parts.host.getAttribute("state") === "error" && parts.host.getAttribute("is-valid") === "false" && normalizeChoiceText(parts.host.getAttribute("validation-message")) === "is required" && [parts.host, parts.select, parts.trigger].every(element => {
    const isInvalid = element.getAttribute("aria-invalid") === "true";
    return (!isInvalid || !!errorState.invalid.get(element)) && (isInvalid || errorState.invalid.set(element, false), true);
  }) && !parts.root.querySelector("#errorMessage")?.textContent?.trim();
}
function isDropdownEmpty(parts) {
  const valueField = parts.host.getAttribute("value-field") || "id";
  const selectedLabel = parts.trigger.querySelector("#selected-label, .selected-label");
  const hasSelectedOption = [...(listboxesByHost.get(parts.host) || [])].some(listbox => listbox.isConnected && Array.from(listbox.querySelectorAll('[aria-selected="true"]')).some(optionElement => !!optionElement.getAttribute("value")?.trim()));
  return !selectedLabel?.textContent?.trim() && !hasSelectedOption && !readFieldValue(parts.host.value, valueField) && !readFieldValue(parts.select.selectedValue, valueField) && !readFieldValue(parts.select.value, valueField);
}
function trackRequiredErrorRecovery(parts, errorState) {
  const field = parts.host.closest(".mdf-validated-field");
  const labels = field?.querySelectorAll(errorState.labelSelector);
  if (labels?.length !== 1 || !(labels[0] instanceof HTMLLabelElement) || resolveAdpWfnDropdown(field, labels[0]) !== parts.host || parts.host.getAttribute("label-text")?.trim() !== errorState.label || parts.root.querySelector("#errorMessage")?.textContent?.trim()) return false;
  const stateAttr = parts.host.getAttribute("state");
  const isValidAttr = parts.host.getAttribute("is-valid");
  const validationMessage = normalizeChoiceText(parts.host.getAttribute("validation-message"));
  const labelText = normalizeChoiceText(labels[0].textContent?.replace(/\*+/g, ""));
  const checks = [["state", stateAttr === "error", !stateAttr || stateAttr === "normal"], ["validity", isValidAttr === "false", !isValidAttr || isValidAttr === "true"], ["message", validationMessage === "is required", !validationMessage], ["label", labelText === normalizeChoiceText(`${errorState.label} is required`), labelText === normalizeChoiceText(errorState.label)]];
  for (const [checkName, isStillError, isCleared] of checks) if (isStillError) {
    if (!errorState.remaining.has(checkName)) return false;
  } else {
    if (!isCleared) return false;
    errorState.remaining.delete(checkName);
  }
  return [parts.host, parts.select, parts.trigger].every(element => {
    const isInvalid = element.getAttribute("aria-invalid") === "true";
    return (!isInvalid || !!errorState.invalid.get(element)) && (isInvalid || errorState.invalid.set(element, false), true);
  });
}
function captureRequiredErrorState(parts, labelSelector = adpWorkforcenowJson.selectorTables.MDF_LABEL_CSS[0]) {
  const errorState = {
    label: parts.host.getAttribute("label-text")?.trim() || "",
    labelSelector,
    remaining: new Set(["state", "validity", "message", "label"]),
    invalid: new Map([parts.host, parts.select, parts.trigger].map(element => [element, element.getAttribute("aria-invalid") === "true"]))
  };
  return isDropdownUsable(parts) && isDropdownEmpty(parts) && isRequiredErrorState(parts, errorState) ? errorState : null;
}
function canInteractWithDropdown(parts, errorState) {
  return isDropdownValid(parts) || !!(errorState && isDropdownUsable(parts) && isDropdownEmpty(parts) && isRequiredErrorState(parts, errorState));
}
function getVisibleListboxes(parts) {
  const listboxes = new Set(listboxesByHost.get(parts.host));
  for (const owner of [parts.trigger, ...parts.root.querySelectorAll("[aria-controls], [aria-owns]")]) for (const attributeName of ["aria-controls", "aria-owns"]) for (const listboxId of (owner.getAttribute(attributeName) || "").split(/\s+/).filter(Boolean)) {
    if (parts.root.getElementById(listboxId) || [...listboxes].some(knownListbox => knownListbox.id === listboxId)) continue;
    const matches = Array.from(document.querySelectorAll('[role="listbox"]')).filter(listbox => listbox.id === listboxId);
    if (matches.length === 1) listboxes.add(matches[0]);
  }
  listboxesByHost.set(parts.host, listboxes);
  return [...listboxes].filter(isElementVisible);
}
function findUniqueOption(options, target) {
  const normalizedTarget = normalizeChoiceText(target);
  if (!normalizedTarget) return null;
  const matches = options.filter(option => [option.label, option.value, option.label.replace(/^[A-Z]{2}\s*[-\u2013]\s*/, "")].some(text => normalizeChoiceText(text) === normalizedTarget));
  if (matches.length !== 1) return null;
  const match = matches[0];
  return match.disabled || options.filter(sameValueOption => normalizeChoiceText(sameValueOption.value) === normalizeChoiceText(match.value)).length !== 1 || options.filter(sameLabelOption => normalizeChoiceText(sameLabelOption.label) === normalizeChoiceText(match.label)).length !== 1 ? null : match;
}
function readCommittedOption(parts) {
  const valueField = parts.host.getAttribute("value-field") || "id";
  const selectedElements = [...new Set([...(listboxesByHost.get(parts.host) || [])].flatMap(listbox => listbox.isConnected ? Array.from(listbox.querySelectorAll('[aria-selected="true"]')) : []))];
  if (selectedElements.length !== 1 || !isElementEnabled(selectedElements[0])) return null;
  const selectedValue = selectedElements[0].getAttribute("value")?.trim() || "";
  const selectedOption = findUniqueOption(getDropdownOptions(parts), selectedValue);
  if (!selectedOption || normalizeChoiceText(getOptionText(selectedElements[0])) !== normalizeChoiceText(selectedOption.label)) return null;
  const selectedLabels = Array.from(parts.trigger.querySelectorAll('.selected-label, #selected-label, [part="selected-label"]')).filter(labelNode => !!labelNode.textContent?.trim());
  if (selectedLabels.length !== 1 || normalizeChoiceText(selectedLabels[0].textContent) !== normalizeChoiceText(selectedOption.label)) return null;
  const valueSources = [[parts.host, "value"], [parts.select, "value"], [parts.select, "selectedValue"]];
  for (const [source, property] of valueSources) if (property in source && readFieldValue(source[property], valueField) !== selectedOption.value) return null;
  return selectedOption;
}
export function readAdpWfnDropdownDisplay(element) {
  const parts = getDropdownParts(element);
  return parts && readCommittedOption(parts)?.label || "";
}
function closeDropdown(parts) {
  if (parts.trigger.getAttribute("aria-expanded") === "true") parts.trigger.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Escape",
    code: "Escape",
    bubbles: true,
    composed: true,
    cancelable: true
  }));
}
async function openDropdown(parts, errorState = null) {
  if (!canInteractWithDropdown(parts, errorState)) return null;
  if (parts.trigger.getAttribute("aria-expanded") !== "true") parts.trigger.click();
  const deadline = Date.now() + 1200;
  for (;;) {
    if (!canInteractWithDropdown(parts, errorState)) return null;
    const visibleListboxes = getVisibleListboxes(parts);
    if (visibleListboxes.length > 1) return null;
    if (visibleListboxes.length === 1 && parts.trigger.getAttribute("aria-expanded") === "true") return visibleListboxes[0];
    if (Date.now() >= deadline) return null;
    await delay(50);
  }
}
export async function getAdpWfnDropdownOptionElements(element, shouldClose = true) {
  const parts = getDropdownParts(element);
  if (!parts) return [];
  try {
    const listbox = await openDropdown(parts, captureRequiredErrorState(parts));
    return listbox ? Array.from(listbox.querySelectorAll('[role="option"], sdf-select-item')).filter(optionElement => !!getOptionText(optionElement)) : [];
  } finally {
    if (shouldClose) closeDropdown(parts);
  }
}
export async function fillAdpWfnDropdown(element, value, labelSelector = adpWorkforcenowJson.selectorTables.MDF_LABEL_CSS[0], canCommit) {
  const parts = getDropdownParts(element);
  if (!parts || !isDropdownUsable(parts)) return false;
  const errorState = captureRequiredErrorState(parts, labelSelector);
  if (!isDropdownValid(parts) && !errorState) return false;
  const targetOption = findUniqueOption(getDropdownOptions(parts), value);
  if (!targetOption) return false;
  if (readCommittedOption(parts)?.value === targetOption.value) return true;
  try {
    const listbox = await openDropdown(parts, errorState);
    if (!listbox) return false;
    const optionElements = Array.from(listbox.querySelectorAll('[role="option"], sdf-select-item')).filter(optionElement => optionElement.getAttribute("value") === targetOption.value && normalizeChoiceText(getOptionText(optionElement)) === normalizeChoiceText(targetOption.label));
    if (optionElements.length !== 1 || !isElementVisible(optionElements[0]) || !isElementEnabled(optionElements[0]) || !canInteractWithDropdown(parts, errorState) || canCommit && !canCommit(element)) return false;
    optionElements[0].click();
    const deadline = Date.now() + 1200;
    let committedAt = 0;
    let hasSettled = false;
    for (;;) {
      if (!isDropdownUsable(parts) || optionElements[0].isConnected && !isElementEnabled(optionElements[0]) || errorState && !trackRequiredErrorRecovery(parts, errorState)) return false;
      if (!isDropdownValid(parts) || errorState && errorState.remaining.size > 0) {
        if (hasSettled || !errorState || Date.now() >= deadline) return false;
        await delay(50);
        continue;
      }
      hasSettled = true;
      const isCommitted = readCommittedOption(parts)?.value === targetOption.value;
      if (isCommitted) {
        committedAt ||= Date.now();
        if (Date.now() - committedAt >= 300) return true;
      } else if (committedAt) return false;
      if (Date.now() >= deadline) return false;
      await delay(50);
    }
  } finally {
    closeDropdown(parts);
  }
}
