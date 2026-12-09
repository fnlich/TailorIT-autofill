import { sendToBackground } from "../../platform/messaging";
import { classTokens } from "./rules-contract";
import { CHECKBOX_GROUP_SELECTOR, ASHBY_DOM_FIELD_SELECTOR } from "../../constants/sites/ashby";
export { ASHBY_DOM_FIELD_SELECTOR };
const normalizeLabel = label => label.replace(/\*/g, "").replace(/\s+/g, " ").trim().toLowerCase();
const controlIds = new WeakMap();
const pendingReadbacks = new WeakMap();
let idCounter = 0;
function findUnique(nodes, predicate) {
  const matches = Array.from(nodes).filter(predicate);
  return matches.length === 1 ? matches[0] : null;
}
export function createAshbyDomField(elementOrGetter, label) {
  const element = typeof elementOrGetter === "function" ? elementOrGetter() : elementOrGetter;
  const control = ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(element.tagName) ? element : element.querySelector?.("input, textarea, select") ?? element;
  const fieldEntry = control.closest?.(ASHBY_DOM_FIELD_SELECTOR);
  const fieldPath = control.closest?.("[data-field-path]")?.getAttribute("data-field-path");
  const controlName = control.name;
  const controlId = control.id;
  const tagName = control.tagName;
  const controlType = control.type;
  if (!controlIds.has(control)) controlIds.set(control, ++idCounter);
  const key = JSON.stringify([label, controlId || fieldPath || controlIds.get(control), tagName, controlType, controlName]);
  return {
    key,
    label,
    getControl() {
      const ownerDoc = control.ownerDocument ?? document;
      if (controlId) {
        const controlById = findUnique(ownerDoc.querySelectorAll("[id]"), node => node.id === controlId);
        if (controlById?.tagName === tagName) return controlById;
      }
      if (control.isConnected) return control;
      const container = fieldPath ? findUnique(ownerDoc.querySelectorAll("[data-field-path]"), node => node.getAttribute("data-field-path") === fieldPath) : fieldEntry?.isConnected ? fieldEntry : null;
      if (!container) return null;
      if ((controlType === "radio" || controlType === "checkbox") && controlName) {
        const groupInputs = Array.from(container.querySelectorAll("input")).filter(input => input.type === controlType && input.name === controlName);
        if (groupInputs.length) return groupInputs.find(input => input.checked) ?? groupInputs[0];
      }
      return findUnique(container.querySelectorAll("input, textarea, select, button"), candidate => candidate.tagName === tagName && candidate.type === controlType && (controlName ? candidate.name === controlName : tagName === "BUTTON" && candidate.getAttribute("data-option") === control.getAttribute("data-option")));
    }
  };
}
function isControlValid(control) {
  return !!control && control.getAttribute("aria-invalid") !== "true" && !control.closest('[aria-invalid="true"]') && control.validity?.valid !== false;
}
async function readComboboxSelection(control) {
  let timeoutId;
  const combobox = control;
  if (!combobox.value?.trim() || combobox.getAttribute("aria-expanded") === "true") return false;
  const marker = `ti-dom-${Date.now()}-${++idCounter}`;
  const previousMarker = combobox.getAttribute("data-ti-ashby-dom-readback");
  combobox.setAttribute("data-ti-ashby-dom-readback", marker);
  const valueBefore = combobox.value;
  try {
    const response = await Promise.race([sendToBackground({
      name: "readAshbyDomSelection",
      body: {
        marker
      }
    }), new Promise(resolve => {
      timeoutId = setTimeout(() => resolve(null), 1000);
    })]);
    return response?.committed === true && combobox.isConnected && combobox.value === valueBefore && combobox.getAttribute("aria-expanded") !== "true" && isControlValid(combobox);
  } catch {
    return false;
  } finally {
    clearTimeout(timeoutId);
    if (previousMarker === null) combobox.removeAttribute("data-ti-ashby-dom-readback");else combobox.setAttribute("data-ti-ashby-dom-readback", previousMarker);
  }
}
function readComboboxSelectionOnce(control) {
  const pending = pendingReadbacks.get(control);
  if (pending) return pending;
  const readback = readComboboxSelection(control).finally(() => pendingReadbacks.delete(control));
  pendingReadbacks.set(control, readback);
  return readback;
}
export async function readAshbyDomField(field) {
  const control = field.getControl();
  if (!control?.isConnected || control.getAttribute("aria-invalid") === "true" || control.closest('[aria-invalid="true"]')) return false;
  const fieldEntry = control.closest(ASHBY_DOM_FIELD_SELECTOR);
  if (control.type === "file") {
    if (fieldEntry?.querySelector('[aria-busy="true"]')) return false;
    const deleteButton = fieldEntry?.querySelector('button[title="Delete file"]');
    return !!control.files?.length || !!deleteButton && !deleteButton.disabled;
  }
  const yesNoGroup = control.closest('[class*="_yesno_"]');
  if (yesNoGroup) {
    const activeClass = classTokens.active();
    const activeButtons = Array.from(yesNoGroup.querySelectorAll("button")).filter(button => button.getAttribute("aria-pressed") === "true" || !!activeClass && button.className.includes(activeClass));
    return activeButtons.length === 1 && isControlValid(activeButtons[0]);
  }
  if (!isControlValid(control)) return false;
  if (control.type === "radio") {
    const radioScope = control.name === "communicationConsent" ? control.closest(".ashby-application-form-texting-consent-description") : fieldEntry ?? control.parentElement;
    const checkedRadios = Array.from(radioScope?.querySelectorAll('input[type="radio"]') ?? []).filter(radio => radio.name === control.name && radio.checked);
    return checkedRadios.length === 1 && isControlValid(checkedRadios[0]);
  }
  const pressedOptions = Array.from(fieldEntry?.querySelectorAll('[data-option][aria-pressed="true"]') ?? []);
  if (pressedOptions.length) return pressedOptions.length === 1 && isControlValid(pressedOptions[0]);
  if (control.type === "checkbox") {
    const checkboxGroup = control.closest(CHECKBOX_GROUP_SELECTOR);
    const checkboxes = Array.from((checkboxGroup ?? fieldEntry)?.querySelectorAll('input[type="checkbox"]') ?? [control]);
    return checkboxes.some(checkbox => (checkboxGroup ? checkbox.closest(CHECKBOX_GROUP_SELECTOR) === checkboxGroup : checkbox.name === control.name) && checkbox.checked && isControlValid(checkbox));
  }
  if (control.tagName === "SELECT") {
    const selectedOptions = Array.from(control.selectedOptions);
    return selectedOptions.some(option => !!option.value.trim() && !option.disabled);
  }
  return control.getAttribute("role") === "combobox" || control.getAttribute("aria-autocomplete") ? readComboboxSelectionOnce(control) : (control.tagName === "INPUT" || control.tagName === "TEXTAREA") && !["hidden", "button", "submit", "reset"].includes(control.type) && !!control.value?.trim();
}
export function isAshbyProgressLabel(progress, label) {
  return progress.fieldStatus.fieldRequiredStatus.some(requiredField => normalizeLabel(requiredField.label) === normalizeLabel(label));
}
export async function reconcileAshbyDomProgress(fields, progress, shouldContinue = () => true) {
  const fieldsByLabel = new Map();
  for (const field of fields) {
    if (!isAshbyProgressLabel(progress, field.label)) continue;
    const labelKey = normalizeLabel(field.label);
    fieldsByLabel.set(labelKey, [...(fieldsByLabel.get(labelKey) ?? []), field]);
  }
  let retainedCount = 0;
  let revokedCount = 0;
  for (const fieldGroup of fieldsByLabel.values()) {
    const isFilled = (await Promise.all(fieldGroup.map(readAshbyDomField))).every(Boolean);
    if (!shouldContinue()) return {
      retainedCount,
      revokedCount
    };
    const wasFilled = Array.from(progress.fieldStatus.filledFields).some(filledLabel => normalizeLabel(filledLabel) === normalizeLabel(fieldGroup[0].label));
    const wasMissing = Array.from(progress.fieldStatus.missingFields ?? []).some(missingLabel => normalizeLabel(missingLabel) === normalizeLabel(fieldGroup[0].label));
    if (isFilled) {
      if (!wasFilled) progress.updateFilledProgress(fieldGroup[0].label);
      retainedCount++;
    } else {
      if (wasFilled || !wasMissing) progress.updateMissedProgress(fieldGroup[0].label);
      if (wasFilled) revokedCount++;
    }
  }
  return {
    retainedCount: Array.from(progress.fieldStatus.filledFields).length,
    revokedCount
  };
}
export function watchAshbyDomProgress(getFields, progress) {
  let debounceTimer;
  const abortController = new AbortController();
  let isRunning = false;
  let isRerunRequested = false;
  let isStopped = false;
  const reconcile = async () => {
    if (isRunning) {
      isRerunRequested = true;
      return;
    }
    isRunning = true;
    try {
      do {
        isRerunRequested = false;
        if (!isStopped) await reconcileAshbyDomProgress(getFields(), progress, () => !isStopped && !isRerunRequested);
      } while (isRerunRequested && !isStopped);
      if (!isStopped) progress.syncProgress?.();
    } finally {
      isRunning = false;
    }
  };
  const scheduleReconcile = () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      reconcile();
    }, 60);
  };
  for (const eventName of ["input", "change", "click", "focusout"]) document.addEventListener(eventName, scheduleReconcile, {
    capture: true,
    signal: abortController.signal
  });
  const isFieldNode = node => node instanceof Element && (!!node.closest(ASHBY_DOM_FIELD_SELECTOR) || node.matches(ASHBY_DOM_FIELD_SELECTOR) || !!node.querySelector(ASHBY_DOM_FIELD_SELECTOR));
  const observer = new MutationObserver(mutations => {
    if (mutations.some(mutation => isFieldNode(mutation.target) || [...mutation.addedNodes, ...mutation.removedNodes].some(isFieldNode))) scheduleReconcile();
  });
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["checked", "selected", "aria-pressed", "aria-invalid", "aria-expanded", "class"]
  });
  return () => {
    isStopped = true;
    clearTimeout(debounceTimer);
    abortController.abort();
    observer.disconnect();
  };
}
