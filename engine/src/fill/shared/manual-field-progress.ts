import { FIELD_TYPE } from "../../constants/core-enums";
import { normalizeFieldLabel } from "../../utils/field-label";
function getFieldElements(field) {
  const input = field.$input;
  const elements = [...(Array.isArray(input) ? input : input ? [input] : []), ...(field.$checkboxs ?? [])].filter(element => element instanceof HTMLElement);
  if (field.type === FIELD_TYPE.RADIOGROUP) for (const radio of [...elements]) if (radio instanceof HTMLInputElement && radio.type === "radio" && radio.name) elements.push(...Array.from(radio.ownerDocument.querySelectorAll<HTMLInputElement>('input[type="radio"]')).filter(candidate => candidate.name === radio.name && candidate.form === radio.form));
  return [...new Set(elements)];
}
function hasElementValue(element) {
  if (element.tagName === "INPUT") {
    const inputElement = element;
    return inputElement.type === "checkbox" || inputElement.type === "radio" ? inputElement.checked : inputElement.type === "file" ? !!inputElement.files?.length : !!inputElement.value.trim();
  }
  return element.tagName === "TEXTAREA" || element.tagName === "SELECT" || element.tagName === "BUTTON" && element.getAttribute("aria-haspopup") === "listbox" ? !!element.value.trim() : element.getAttribute("aria-selected") === "true" || !!element.getAttribute("data-value");
}
export function bindManualFieldProgress(fields, progressTracker, options: Record<string, any> = {}) {
  let refreshTimer;
  if (typeof document === "undefined" || typeof document.addEventListener !== "function") return () => {};
  const abortController = new AbortController();
  const scheduleProgressRefresh = () => {
    if (options.onProgressRefresh && !abortController.signal.aborted) {
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => {
        if (!abortController.signal.aborted) options.onProgressRefresh?.();
      }, 0);
    }
  };
  const nativeSelectFields = options.hasCommittedNativeSelectValue ? fields.filter(field => getFieldElements(field).some(element => element.tagName === "SELECT")) : [];
  const shouldPublishFieldProgress = field => options.shouldPublishFieldProgress?.(field) !== false;
  const syncNativeSelectProgress = field => {
    if (!shouldPublishFieldProgress(field)) return;
    const normalizedLabel = normalizeFieldLabel(field.label);
    if (!progressTracker.fieldStatus.fieldRequiredStatus.some(status => normalizeFieldLabel(status.label) === normalizedLabel)) return;
    const selectElements = getFieldElements(field).filter(element => element.tagName === "SELECT" && element.isConnected);
    if (!selectElements.length) return;
    const hasValue = selectElements.some(select => options.hasCommittedNativeSelectValue(select));
    const isMarkedFilled = progressTracker.fieldStatus.filledFields.some(filledLabel => normalizeFieldLabel(filledLabel) === normalizedLabel);
    if (hasValue !== isMarkedFilled) {
      if (hasValue) progressTracker.updateFilledProgress(field.label);else progressTracker.updateMissedProgress(field.label);
      progressTracker.syncProgress();
    }
  };
  const nativeSelectObserver = nativeSelectFields.length && typeof MutationObserver !== "undefined" ? new MutationObserver(() => {
    nativeSelectFields.forEach(syncNativeSelectProgress);
    scheduleProgressRefresh();
  }) : undefined;
  for (const selectField of nativeSelectFields) for (const selectElement of getFieldElements(selectField)) if (selectElement.tagName === "SELECT") nativeSelectObserver?.observe(selectElement.parentElement ?? selectElement, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["selected", "value", "disabled"]
  });
  nativeSelectFields.forEach(syncNativeSelectProgress);
  scheduleProgressRefresh();
  const getNativeValueSnapshot = () => JSON.stringify(fields.flatMap(field => getFieldElements(field).flatMap(element => {
    const liveElement = element.isConnected ? element : element.id ? element.ownerDocument.getElementById(element.id) : null;
    if (!liveElement) return [];
    const controls = liveElement.matches("input,select,textarea") ? [liveElement] : Array.from(liveElement.querySelectorAll("input,select,textarea"));
    return controls.map(control => {
      const formControl = control as any;
      return [formControl.id, formControl.value, formControl.checked, formControl.disabled, formControl.validity?.valid, formControl.getAttribute("aria-invalid"), formControl.getClientRects().length > 0, getComputedStyle(formControl).visibility];
    });
  })));
  let lastNativeValueSnapshot = options.observeNativeValueChanges ? getNativeValueSnapshot() : "";
  const nativeValuePollTimer = options.observeNativeValueChanges && options.onProgressRefresh ? setInterval(() => {
    if (document.visibilityState === "hidden" || abortController.signal.aborted) return;
    const snapshot = getNativeValueSnapshot();
    if (snapshot !== lastNativeValueSnapshot) {
      lastNativeValueSnapshot = snapshot;
      scheduleProgressRefresh();
    }
  }, 750) : undefined;
  const checkboxFields = options.hasCommittedCheckboxValue ? fields.filter(field => field.type === FIELD_TYPE.CHECKBOX && options.hasCommittedCheckboxValue?.(field) !== undefined) : [];
  const checkboxObserver = checkboxFields.length && typeof MutationObserver !== "undefined" ? new MutationObserver(() => {
    for (const checkboxField of checkboxFields) {
      if (!shouldPublishFieldProgress(checkboxField)) {
        scheduleProgressRefresh();
        continue;
      }
      const normalizedLabel = normalizeFieldLabel(checkboxField.label);
      if (!normalizedLabel || !progressTracker.fieldStatus.fieldRequiredStatus.some(status => normalizeFieldLabel(status.label) === normalizedLabel)) continue;
      const hasValue = options.hasCommittedCheckboxValue?.(checkboxField);
      if (hasValue === undefined) continue;
      const isMarkedFilled = progressTracker.fieldStatus.filledFields.some(filledLabel => normalizeFieldLabel(filledLabel) === normalizedLabel);
      if (hasValue !== isMarkedFilled) {
        if (hasValue) progressTracker.updateFilledProgress(checkboxField.label);else progressTracker.updateMissedProgress(checkboxField.label);
        progressTracker.syncProgress();
      }
    }
  }) : undefined;
  if (checkboxObserver) {
    const observedRoots = new Set();
    for (const checkboxField of checkboxFields) for (const checkboxElement of getFieldElements(checkboxField)) for (const ancestor of [checkboxElement, checkboxElement.parentElement, checkboxElement.parentElement?.parentElement, checkboxElement.closest("label")]) if (ancestor && ancestor !== document.body && ancestor !== document.documentElement && !["FORM", "MAIN", "BODY", "HTML"].includes(ancestor.tagName)) observedRoots.add(ancestor);
    for (const observedRoot of observedRoots) checkboxObserver.observe(observedRoot, {
      attributes: true,
      attributeFilter: ["aria-checked", "class", "data-ti-workday-forced-checkbox"],
      childList: true,
      subtree: true
    });
  }
  const committedValueRoots = new Map();
  if (options.hasCommittedValue) {
    for (const field of fields) if (options.getCommittedValueRoot) {
      const valueRoot = options.getCommittedValueRoot(field);
      if (valueRoot) committedValueRoots.set(field, [valueRoot]);
    } else if (field.type === FIELD_TYPE.SELECT || field.type === FIELD_TYPE.SEARCH) {
      const fieldElements = getFieldElements(field);
      if (fieldElements.some(element => element.tagName !== "SELECT")) committedValueRoots.set(field, fieldElements);
    }
  }
  const committedValueObserver = committedValueRoots.size && typeof MutationObserver !== "undefined" ? new MutationObserver(() => {
    for (const [field, roots] of committedValueRoots) {
      if (!shouldPublishFieldProgress(field)) {
        scheduleProgressRefresh();
        continue;
      }
      if (!roots.some(root => root.isConnected)) continue;
      const normalizedLabel = normalizeFieldLabel(field.label);
      if (!normalizedLabel || !progressTracker.fieldStatus.fieldRequiredStatus.some(status => normalizeFieldLabel(status.label) === normalizedLabel)) continue;
      const hasValue = options.hasCommittedValue?.(field);
      if (hasValue === undefined) continue;
      const isMarkedFilled = progressTracker.fieldStatus.filledFields.some(filledLabel => normalizeFieldLabel(filledLabel) === normalizedLabel);
      if (hasValue !== isMarkedFilled) {
        if (hasValue) progressTracker.updateFilledProgress(field.label);else progressTracker.updateMissedProgress(field.label);
        progressTracker.syncProgress();
      }
    }
  }) : undefined;
  if (committedValueObserver) for (const roots of committedValueRoots.values()) for (const root of roots) committedValueObserver.observe(root, {
    childList: true,
    subtree: true,
    characterData: true
  });
  const handleFieldEvent = event => {
    if (!(event.target instanceof HTMLElement)) return;
    const target = event.target;
    const matchedFields = fields.filter(candidateField => {
      const field = candidateField;
      if (field.type === FIELD_TYPE.SEARCH || field.type === FIELD_TYPE.ASHBY_SEARCH) return false;
      const elements = getFieldElements(field);
      return elements.some(element => element === target || element.contains(target) || element.id && target.id === element.id || element instanceof HTMLInputElement && target instanceof HTMLInputElement && element.name && target.name === element.name && element.type === target.type || field.$radioParent?.contains(target) && target instanceof HTMLInputElement && (target.type === "radio" || target.type === "checkbox") || element instanceof HTMLInputElement && (element.type === "checkbox" || element.type === "radio") && element.name && target instanceof HTMLInputElement && target.name === element.name && target.type === element.type);
    });
    if (matchedFields.length) scheduleProgressRefresh();
    if (!matchedFields.length || new Set(matchedFields.map(field => normalizeFieldLabel(field.label))).size !== 1) return;
    const matchedField = matchedFields[0];
    if (matchedFields.some(field => !shouldPublishFieldProgress(field))) return;
    const normalizedLabel = normalizeFieldLabel(matchedField.label);
    if (!normalizedLabel || !progressTracker.fieldStatus.fieldRequiredStatus.some(status => normalizeFieldLabel(status.label) === normalizedLabel)) return;
    const isMarkedFilled = progressTracker.fieldStatus.filledFields.some(filledLabel => normalizeFieldLabel(filledLabel) === normalizedLabel);
    const fieldElements = getFieldElements(matchedField);
    if (options.hasCommittedNativeSelectValue && fieldElements.some(element => element.tagName === "SELECT")) {
      syncNativeSelectProgress(matchedField);
      return;
    }
    const committedValue = committedValueRoots.has(matchedField) ? options.hasCommittedValue?.(matchedField) : undefined;
    const committedCheckboxValue = matchedField.type === FIELD_TYPE.CHECKBOX ? options.hasCommittedCheckboxValue?.(matchedField) : undefined;
    const hasValue = committedCheckboxValue !== undefined ? committedCheckboxValue : matchedField.type === FIELD_TYPE.DATE && options.hasCommittedDateValue ? options.hasCommittedDateValue(matchedField) : committedValue ?? (fieldElements.some(element => element.isConnected && hasElementValue(element)) || hasElementValue(target));
    if (hasValue !== isMarkedFilled) {
      if (hasValue) progressTracker.updateFilledProgress(matchedField.label);else progressTracker.updateMissedProgress(matchedField.label);
      progressTracker.syncProgress();
    }
  };
  document.addEventListener("input", handleFieldEvent, {
    capture: true,
    signal: abortController.signal
  });
  document.addEventListener("change", handleFieldEvent, {
    capture: true,
    signal: abortController.signal
  });
  document.addEventListener("click", event => {
    if (!(event.target instanceof HTMLElement)) return;
    const option = event.target.closest('[role="option"][data-value]');
    const listbox = option?.closest('[role="listbox"][id]');
    if (!listbox || !option?.getAttribute("data-value")) return;
    const triggerButton = Array.from(document.querySelectorAll('button[aria-haspopup="listbox"][aria-controls]')).find(button => button.getAttribute("aria-controls") === listbox.id);
    if (triggerButton) setTimeout(() => handleFieldEvent({
      target: triggerButton
    }), 0);
  }, {
    capture: true,
    signal: abortController.signal
  });
  return () => {
    abortController.abort();
    clearTimeout(refreshTimer);
    clearInterval(nativeValuePollTimer);
    nativeSelectObserver?.disconnect();
    committedValueObserver?.disconnect();
    checkboxObserver?.disconnect();
  };
}
