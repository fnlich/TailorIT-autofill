import { checkpoint } from "../../fill/methods/cancellation";
import { delay } from "../../utils/delay";
import { FIELD_TYPE } from "../../constants/core-enums";
import { SUCCESSFACTORS_COUNTRY_LABELS } from "../../constants/sites/successfactors-countries";
import { getSuccessFactorsUI5Host, successFactorsComposedClosest, getSuccessFactorsControlForm, SUCCESSFACTORS_UI5_STEP } from "./control-owner";
import { hasSuccessFactorsFieldValidationError } from "./field-validation";
import { UI5_FORM_ITEM_SELECTOR, UI5_SUGGESTION_ITEM_SELECTOR, UI5_FIELDS_UI5_DATE_PICKER_SELECTOR } from "../../constants/sites/successfactors";
let lastGenerationTracker;
let preparedOptionsByHost = new WeakMap();
function getDependencySignatures(form) {
  return Array.from(form?.querySelectorAll("ui5-input-xweb-dynamic-content, ui5-combobox-xweb-dynamic-content, ui5-select-xweb-dynamic-content") || []).map(control => ({
    node: control,
    signature: JSON.stringify([control.getAttribute("value"), control.shadowRoot?.querySelector("input")?.value, control.getAttribute("disabled"), control.getAttribute("readonly"), control.getAttribute("accessible-name")])
  }));
}
const normalizeText = text => text.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
function isRenderedVisible(element) {
  if (element.isConnected !== true || !Array.from(element.getClientRects()).some(rect => rect.width > 0 && rect.height > 0)) return false;
  const visited = new Set();
  for (let current = element; current && !visited.has(current);) {
    visited.add(current);
    if (current.hasAttribute("hidden") || current.hasAttribute("inert") || current.getAttribute("aria-hidden") === "true") return false;
    const style = current.ownerDocument.defaultView?.getComputedStyle(current);
    if (style?.display === "none" || style?.visibility === "hidden" || style?.visibility === "collapse") return false;
    current = current.assignedSlot || current.parentElement || current.getRootNode?.()?.host || null;
  }
  return true;
}
const committedSelections = new WeakMap();
function disposeCommittedSelection(input) {
  const selection = committedSelections.get(input);
  committedSelections.delete(input);
  selection?.dispose();
}
function trackCommittedSelection(input, host, targetValue, isContextValid) {
  disposeCommittedSelection(input);
  let observer = null;
  const hasAttributeChanges = records => records.some(record => record.oldValue !== record.target.getAttribute(record.attributeName));
  const isStillValid = () => hasAttributeChanges(observer?.takeRecords() || []) ? (disposeCommittedSelection(input), false) : isContextValid() && normalizeText(input.value) === normalizeText(targetValue) && normalizeText(host.getAttribute("value") || "") === normalizeText(targetValue) && input.validity?.valid !== false && !hasSuccessFactorsFieldValidationError(input);
  const invalidate = () => disposeCommittedSelection(input);
  const handleFocusOut = () => {
    if (!isStillValid()) invalidate();
  };
  for (const eventTarget of [input, host]) for (const eventName of ["input", "change", "selection-change"]) eventTarget.addEventListener(eventName, invalidate);
  input.addEventListener("blur", handleFocusOut);
  host.addEventListener("focusout", handleFocusOut);
  observer = typeof MutationObserver === "function" ? new MutationObserver(mutations => {
    if (hasAttributeChanges(mutations)) invalidate();
  }) : null;
  const observedAttributes = ["value", "aria-invalid", "value-state", "disabled", "readonly", "aria-label", "accessible-name"];
  for (const observedNode of [input, host]) observer?.observe(observedNode, {
    attributes: true,
    attributeOldValue: true,
    attributeFilter: observedAttributes
  });
  committedSelections.set(input, {
    host,
    target: normalizeText(targetValue),
    valid: isStillValid,
    dispose: () => {
      for (const eventTarget of [input, host]) for (const eventName of ["input", "change", "selection-change"]) eventTarget.removeEventListener(eventName, invalidate);
      input.removeEventListener("blur", handleFocusOut);
      host.removeEventListener("focusout", handleFocusOut);
      observer?.disconnect();
    }
  });
}
export function isSuccessFactorsUI5SuggestionInput(input) {
  return getSuccessFactorsUI5Host(input)?.hasAttribute("show-suggestions") === true;
}
function findFormItemInputs(formItem) {
  const roots = [formItem];
  const inputs = [];
  for (let i = 0; i < roots.length; i++) for (const node of roots[i].querySelectorAll("*")) {
    if (node.shadowRoot) roots.push(node.shadowRoot);
    if (["INPUT", "TEXTAREA"].includes(node.tagName) && successFactorsComposedClosest(node, UI5_FORM_ITEM_SELECTOR) === formItem && !["hidden", "password", "file", "button", "submit"].includes(node.type) && isRenderedVisible(node)) inputs.push(node);
  }
  return inputs;
}
function getSuggestionTexts(host) {
  return Array.from(host.querySelectorAll(UI5_SUGGESTION_ITEM_SELECTOR)).filter(item => !item.hasAttribute("disabled") && item.getAttribute("aria-disabled") !== "true").map(item => item.getAttribute("text") || "").filter(Boolean);
}
function getCachedOptions(input, host, label) {
  const cached = preparedOptionsByHost.get(host);
  const currentDependencies = cached ? getDependencySignatures(cached.form) : [];
  return cached?.input === input && input.isConnected && host.isConnected && getSuccessFactorsControlForm(input) === cached.form && successFactorsComposedClosest(input, UI5_FORM_ITEM_SELECTOR) === cached.owner && cached.form?.closest(SUCCESSFACTORS_UI5_STEP) === cached.step && cached.label === label && cached.nativeLabel === input.getAttribute("aria-label") && input.ownerDocument.location.href === cached.href && (!cached.generation?.getGeneration || cached.version !== -1 && cached.generation.getGeneration(cached.form) === cached.version) && currentDependencies.length === cached.dependencies.length && currentDependencies.every((dependency, index) => dependency.node === cached.dependencies[index].node && dependency.signature === cached.dependencies[index].signature) ? [...cached.options] : [];
}
function isSuggestionListOpen(input, host) {
  return input.getAttribute("aria-expanded") === "true" || host.getAttribute("aria-expanded") === "true" || host.hasAttribute("open") || Array.from(host.shadowRoot?.querySelectorAll('[role="listbox"], [open]') || []).some(popover => isRenderedVisible(popover));
}
function getDropdownIconButton(host) {
  const iconButton = host.querySelector('ui5-button-xweb-dynamic-content[slot="icon"][ui5-button]');
  return iconButton?.shadowRoot?.querySelector("button") || null;
}
export async function prepareSuccessFactorsUI5Options(generationTracker) {
  for (const rule of (generationTracker && generationTracker === lastGenerationTracker || (preparedOptionsByHost = new WeakMap()), lastGenerationTracker = generationTracker, extractSuccessFactorsUI5Rules())) {
    const input = rule.$input;
    const host = getSuccessFactorsUI5Host(input);
    if (!host || rule.type !== FIELD_TYPE.SELECT || rule.options?.length || input.disabled || input.readOnly || host.hasAttribute("disabled") || host.hasAttribute("readonly")) continue;
    const form = getSuccessFactorsControlForm(input);
    const isStillAttached = () => input.isConnected && host.isConnected && getSuccessFactorsControlForm(input) === form && isRenderedVisible(input);
    if (isStillAttached()) try {
      input.focus();
      const iconButton = getDropdownIconButton(host);
      if (!(isSuggestionListOpen(input, host) || getSuggestionTexts(host).length)) {
        if (iconButton) iconButton.click();else input.click();
        await delay(50);
      }
      if (!(iconButton || isSuggestionListOpen(input, host) || getSuggestionTexts(host).length)) host.shadowRoot?.querySelector('[name="slim-arrow-down"], [name="navigation-down-arrow"]')?.click();
      let previousSignature = "";
      let stableCount = 0;
      for (let attempt = 0; attempt < 100 && isStillAttached(); attempt++) {
        checkpoint();
        const currentOptions = getSuggestionTexts(host);
        const signature = JSON.stringify(currentOptions);
        if ((stableCount = currentOptions.length && signature === previousSignature ? stableCount + 1 : 0) >= 2) break;
        previousSignature = signature;
        await delay(50);
      }
      const options = isStillAttached() ? getSuggestionTexts(host) : [];
      if (options.length) preparedOptionsByHost.set(host, {
        input,
        form,
        owner: successFactorsComposedClosest(input, UI5_FORM_ITEM_SELECTOR),
        step: form?.closest(SUCCESSFACTORS_UI5_STEP) || null,
        label: rule.label,
        nativeLabel: input.getAttribute("aria-label"),
        href: input.ownerDocument.location.href,
        options: [...options],
        dependencies: getDependencySignatures(form),
        generation: generationTracker,
        version: generationTracker?.getGeneration?.(form)
      });
    } finally {
      if (isStillAttached()) {
        if (typeof KeyboardEvent === "function") input.dispatchEvent(new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true,
          composed: true
        }));
        input.blur();
      }
    }
  }
}
export function extractSuccessFactorsUI5Rules() {
  const steps = Array.from(document.querySelectorAll(SUCCESSFACTORS_UI5_STEP)).filter(isRenderedVisible);
  if (steps.length !== 1) return [];
  const rules = [];
  for (const formItem of steps[0].querySelectorAll(UI5_FORM_ITEM_SELECTOR)) {
    const inputs = findFormItemInputs(formItem);
    if (inputs.length !== 1) continue;
    const input = inputs[0];
    const host = getSuccessFactorsUI5Host(input);
    if (!host || !getSuccessFactorsControlForm(input)) continue;
    const datePicker = successFactorsComposedClosest(input, UI5_FIELDS_UI5_DATE_PICKER_SELECTOR);
    const label = ((datePicker || host).getAttribute("accessible-name") || input.getAttribute("aria-label") || formItem.querySelector('[slot="labelContent"]')?.textContent || "").replace(/^\s*\*\s*/, "").trim();
    if (!label) continue;
    const isRequired = input.required || input.getAttribute("aria-required") === "true" || host.hasAttribute("required") || !!datePicker?.hasAttribute("required");
    const isSuggestion = isSuccessFactorsUI5SuggestionInput(input);
    rules.push({
      type: datePicker ? FIELD_TYPE.DATE : isSuggestion ? FIELD_TYPE.SELECT : FIELD_TYPE.TEXT,
      label,
      required: isRequired,
      $input: input,
      ...(isSuggestion ? {
        options: /^country:?$/i.test(label) ? [...SUCCESSFACTORS_COUNTRY_LABELS] : getSuggestionTexts(host).length ? getSuggestionTexts(host) : getCachedOptions(input, host, label)
      } : {})
    });
  }
  return rules;
}
export async function fillSuccessFactorsUI5Suggestion(input, value) {
  const host = getSuccessFactorsUI5Host(input);
  const form = getSuccessFactorsControlForm(input);
  if (!host || !form || !isSuccessFactorsUI5SuggestionInput(input) || !value.trim()) return false;
  value = value.trim();
  const ownerDoc = input.ownerDocument;
  const initialHref = ownerDoc.location.href;
  const formItem = successFactorsComposedClosest(input, UI5_FORM_ITEM_SELECTOR);
  const ariaLabel = input.getAttribute("aria-label");
  const accessibleName = host.getAttribute("accessible-name");
  const step = form.closest(SUCCESSFACTORS_UI5_STEP);
  const isContextValid = () => input.isConnected === true && host.isConnected === true && input.ownerDocument === ownerDoc && ownerDoc.location.href === initialHref && getSuccessFactorsUI5Host(input) === host && getSuccessFactorsControlForm(input) === form && successFactorsComposedClosest(input, UI5_FORM_ITEM_SELECTOR) === formItem && input.getAttribute("aria-label") === ariaLabel && host.getAttribute("accessible-name") === accessibleName && form.closest(SUCCESSFACTORS_UI5_STEP) === step && !input.disabled && !input.readOnly && !host.hasAttribute("disabled") && !host.hasAttribute("readonly") && isRenderedVisible(input);
  if (!isContextValid()) return false;
  const committed = committedSelections.get(input);
  if (committed) {
    if (committed.host === host && committed.target === normalizeText(value) && committed.valid()) return true;
    disposeCommittedSelection(input);
  }
  const originalValue = input.value;
  let isFilled = false;
  let hasSelectionChanged = false;
  const handleSelectionChange = () => {
    hasSelectionChanged = true;
  };
  host.addEventListener("selection-change", handleSelectionChange);
  const typeQuery = text => {
    input.value = text;
    input.dispatchEvent(typeof InputEvent === "function" ? new InputEvent("input", {
      bubbles: true,
      composed: true,
      inputType: "insertText",
      data: text
    }) : new Event("input", {
      bubbles: true,
      composed: true
    }));
  };
  try {
    input.focus();
    let openedByButton = false;
    if (!isSuggestionListOpen(input, host)) {
      const iconButton = getDropdownIconButton(host);
      if (iconButton) {
        iconButton.click();
        openedByButton = true;
      }
    }
    const queryPrefix = value.trim().replace(/\s+\S+$/, "") || value;
    const partialQuery = queryPrefix === value ? value.slice(0, -1) : queryPrefix;
    const queries = [...(openedByButton ? [null] : []), ...new Set([partialQuery, value].filter(query => query.length > 0))];
    for (const query of queries) {
      if (!isContextValid()) break;
      if (query !== null) typeQuery(query);
      for (let attempt = 0; attempt < 60; attempt++) {
        checkpoint();
        if (!isContextValid()) return false;
        const matchingItems = Array.from(host.querySelectorAll(UI5_SUGGESTION_ITEM_SELECTOR)).filter(item => normalizeText(item.getAttribute("text") || "") === normalizeText(value) && !item.hasAttribute("disabled") && item.getAttribute("aria-disabled") !== "true");
        if (matchingItems.length > 1) return false;
        const optionItem = matchingItems[0]?.shadowRoot?.querySelector('li[part="native-li"][role="option"]');
        if (optionItem && isRenderedVisible(optionItem)) {
          hasSelectionChanged = false;
          optionItem.click();
          let hasBlurred = false;
          for (let settleAttempt = 0; settleAttempt < 40 && (checkpoint(), isContextValid() && (hasBlurred || !hasSelectionChanged || normalizeText(host.getAttribute("value") || "") !== normalizeText(value) || (input.blur(), hasBlurred = true, await delay(100), isContextValid()))); settleAttempt++) {
            if (isFilled = hasBlurred && hasSelectionChanged && normalizeText(input.value) === normalizeText(value) && normalizeText(host.getAttribute("value") || "") === normalizeText(value) && !hasSuccessFactorsFieldValidationError(input)) {
              trackCommittedSelection(input, host, value, isContextValid);
              return true;
            }
            await delay(50);
          }
          return false;
        }
        await delay(50);
      }
    }
    return false;
  } finally {
    host.removeEventListener("selection-change", handleSelectionChange);
    if (!isFilled && isContextValid()) {
      input.value = originalValue;
      input.dispatchEvent(new Event("input", {
        bubbles: true,
        composed: true
      }));
      input.blur();
    }
  }
}
export function getSuccessFactorsUI5Snapshot() {
  return Object.fromEntries(extractSuccessFactorsUI5Rules().map(rule => [rule.label, rule.$input.value || ""]));
}
