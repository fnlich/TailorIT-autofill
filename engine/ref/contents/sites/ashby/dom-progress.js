var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "ASHBY_DOM_FIELD_SELECTOR", () => ASHBY_DOM_FIELD_SELECTOR),
  parcelHelpers.export(exports, "createAshbyDomField", () => createAshbyDomField),
  parcelHelpers.export(exports, "readAshbyDomField", () => readAshbyDomField),
  parcelHelpers.export(exports, "isAshbyProgressLabel", () => isAshbyProgressLabel),
  parcelHelpers.export(exports, "reconcileAshbyDomProgress", () => reconcileAshbyDomProgress),
  parcelHelpers.export(exports, "watchAshbyDomProgress", () => watchAshbyDomProgress);
var _messaging = require("@plasmohq/messaging"),
  _rulesContract = require("./rules-contract");
let CHECKBOX_GROUP_SELECTOR = ".ashby-application-form-input-checkbox-group",
  ASHBY_DOM_FIELD_SELECTOR = `.ashby-application-form-field-entry, .ashby-application-form-input-radio-group, ${CHECKBOX_GROUP_SELECTOR}`,
  normalizeLabel = label => label.replace(/\*/g, "").replace(/\s+/g, " ").trim().toLowerCase(),
  controlIds = new WeakMap,
  pendingReadbacks = new WeakMap,
  idCounter = 0;
function findUnique(nodes, predicate) {
  let matches = Array.from(nodes).filter(predicate);
  return 1 === matches.length ? matches[0] : null
}
function createAshbyDomField(elementOrGetter, label) {
  let element = "function" == typeof elementOrGetter ? elementOrGetter() : elementOrGetter,
    control = ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(element.tagName)
      ? element
      : element.querySelector?.("input, textarea, select") ?? element,
    fieldEntry = control.closest?.(ASHBY_DOM_FIELD_SELECTOR),
    fieldPath = control.closest?.("[data-field-path]")?.getAttribute("data-field-path"),
    controlName = control.name,
    controlId = control.id,
    tagName = control.tagName,
    controlType = control.type;
  controlIds.has(control) || controlIds.set(control, ++idCounter);
  let key = JSON.stringify([label, controlId || fieldPath || controlIds.get(control), tagName, controlType, controlName]);
  return {
    key: key,
    label: label,
    getControl() {
      let ownerDoc = control.ownerDocument ?? document;
      if (controlId) {
        let controlById = findUnique(ownerDoc.querySelectorAll("[id]"), node => node.id === controlId);
        if (controlById?.tagName === tagName) return controlById
      }
      if (control.isConnected) return control;
      let container = fieldPath
        ? findUnique(
          ownerDoc.querySelectorAll("[data-field-path]"),
          node => node.getAttribute("data-field-path") === fieldPath
        )
        : fieldEntry?.isConnected ? fieldEntry : null;
      if (!container) return null;
      if (("radio" === controlType || "checkbox" === controlType) && controlName) {
        let groupInputs = Array.from(container.querySelectorAll("input"))
          .filter(input => input.type === controlType && input.name === controlName);
        if (groupInputs.length) return groupInputs.find(input => input.checked) ?? groupInputs[0]
      }
      return findUnique(
        container.querySelectorAll("input, textarea, select, button"),
        candidate => candidate.tagName === tagName
          && candidate.type === controlType
          && (controlName
            ? candidate.name === controlName
            : "BUTTON" === tagName && candidate.getAttribute("data-option") === control.getAttribute("data-option"))
      )
    }
  }
}
function isControlValid(control) {
  return !!control
    && "true" !== control.getAttribute("aria-invalid")
    && !control.closest('[aria-invalid="true"]')
    && control.validity?.valid !== false
}
async function readComboboxSelection(control) {
  let timeoutId;
  let combobox = control;
  if (!combobox.value?.trim() || "true" === combobox.getAttribute("aria-expanded")) return false;
  let marker = `ti-dom-${Date.now()}-${++idCounter}`,
    previousMarker = combobox.getAttribute("data-ti-ashby-dom-readback");
  combobox.setAttribute("data-ti-ashby-dom-readback", marker);
  let valueBefore = combobox.value;
  try {
    let response = await Promise.race([
      (0, _messaging.sendToBackground)({ name: "readAshbyDomSelection", body: { marker: marker } }),
      new Promise(resolve => {
        timeoutId = setTimeout(() => resolve(null), 1e3)
      })
    ]);
    return response?.committed === true
      && combobox.isConnected
      && combobox.value === valueBefore
      && "true" !== combobox.getAttribute("aria-expanded")
      && isControlValid(combobox)
  } catch {
    return false
  } finally {
    clearTimeout(timeoutId),
      null === previousMarker
        ? combobox.removeAttribute("data-ti-ashby-dom-readback")
        : combobox.setAttribute("data-ti-ashby-dom-readback", previousMarker)
  }
}
function readComboboxSelectionOnce(control) {
  let pending = pendingReadbacks.get(control);
  if (pending) return pending;
  let readback = readComboboxSelection(control).finally(() => pendingReadbacks.delete(control));
  return pendingReadbacks.set(control, readback), readback
}
async function readAshbyDomField(field) {
  let control = field.getControl();
  if (!control?.isConnected || "true" === control.getAttribute("aria-invalid") || control.closest('[aria-invalid="true"]'))
    return false;
  let fieldEntry = control.closest(ASHBY_DOM_FIELD_SELECTOR);
  if ("file" === control.type) {
    if (fieldEntry?.querySelector('[aria-busy="true"]')) return false;
    let deleteButton = fieldEntry?.querySelector('button[title="Delete file"]');
    return !!control.files?.length || !!deleteButton && !deleteButton.disabled
  }
  let yesNoGroup = control.closest('[class*="_yesno_"]');
  if (yesNoGroup) {
    let activeClass = (0, _rulesContract.classTokens).active(),
      activeButtons = Array.from(yesNoGroup.querySelectorAll("button"))
        .filter(button => "true" === button.getAttribute("aria-pressed") || !!activeClass && button.className.includes(activeClass));
    return 1 === activeButtons.length && isControlValid(activeButtons[0])
  }
  if (!isControlValid(control)) return false;
  if ("radio" === control.type) {
    let radioScope = "communicationConsent" === control.name
        ? control.closest(".ashby-application-form-texting-consent-description")
        : fieldEntry ?? control.parentElement,
      checkedRadios = Array.from(radioScope?.querySelectorAll('input[type="radio"]') ?? [])
        .filter(radio => radio.name === control.name && radio.checked);
    return 1 === checkedRadios.length && isControlValid(checkedRadios[0])
  }
  let pressedOptions = Array.from(fieldEntry?.querySelectorAll('[data-option][aria-pressed="true"]') ?? []);
  if (pressedOptions.length) return 1 === pressedOptions.length && isControlValid(pressedOptions[0]);
  if ("checkbox" === control.type) {
    let checkboxGroup = control.closest(CHECKBOX_GROUP_SELECTOR),
      checkboxes = Array.from((checkboxGroup ?? fieldEntry)?.querySelectorAll('input[type="checkbox"]') ?? [control]);
    return checkboxes.some(checkbox => (checkboxGroup ? checkbox.closest(CHECKBOX_GROUP_SELECTOR) === checkboxGroup : checkbox.name === control.name)
      && checkbox.checked
      && isControlValid(checkbox))
  }
  if ("SELECT" === control.tagName) {
    let selectedOptions = Array.from(control.selectedOptions);
    return selectedOptions.some(option => !!option.value.trim() && !option.disabled)
  }
  return "combobox" === control.getAttribute("role") || control.getAttribute("aria-autocomplete")
    ? readComboboxSelectionOnce(control)
    : ("INPUT" === control.tagName || "TEXTAREA" === control.tagName)
      && !["hidden", "button", "submit", "reset"].includes(control.type)
      && !!control.value?.trim()
}
function isAshbyProgressLabel(progress, label) {
  return progress.fieldStatus.fieldRequiredStatus.some(requiredField => normalizeLabel(requiredField.label) === normalizeLabel(label))
}
async function reconcileAshbyDomProgress(fields, progress, shouldContinue = () => true) {
  let fieldsByLabel = new Map;
  for (let field of fields) {
    if (!isAshbyProgressLabel(progress, field.label)) continue;
    let labelKey = normalizeLabel(field.label);
    fieldsByLabel.set(labelKey, [...fieldsByLabel.get(labelKey) ?? [], field])
  }
  let retainedCount = 0, revokedCount = 0;
  for (let fieldGroup of fieldsByLabel.values()) {
    let isFilled = (await Promise.all(fieldGroup.map(readAshbyDomField))).every(Boolean);
    if (!shouldContinue()) return { retainedCount: retainedCount, revokedCount: revokedCount };
    let wasFilled = Array.from(progress.fieldStatus.filledFields)
        .some(filledLabel => normalizeLabel(filledLabel) === normalizeLabel(fieldGroup[0].label)),
      wasMissing = Array.from(progress.fieldStatus.missingFields ?? [])
        .some(missingLabel => normalizeLabel(missingLabel) === normalizeLabel(fieldGroup[0].label));
    isFilled
      ? (wasFilled || progress.updateFilledProgress(fieldGroup[0].label),
        retainedCount++)
      : ((wasFilled || !wasMissing) && progress.updateMissedProgress(fieldGroup[0].label),
        wasFilled && revokedCount++)
  }
  return {
    retainedCount: Array.from(progress.fieldStatus.filledFields).length,
    revokedCount: revokedCount
  }
}
function watchAshbyDomProgress(getFields, progress) {
  let debounceTimer;
  let abortController = new AbortController,
    isRunning = false,
    isRerunRequested = false,
    isStopped = false,
    reconcile = async() => {
      if (isRunning) {
        isRerunRequested = true;
        return
      }
      isRunning = true;
      try {
        do isRerunRequested = false,
          isStopped || await reconcileAshbyDomProgress(getFields(), progress, () => !isStopped && !isRerunRequested);
        while (isRerunRequested && !isStopped)
        isStopped || progress.syncProgress?.()
      } finally {
        isRunning = false
      }
    },
    scheduleReconcile = () => {
      clearTimeout(debounceTimer),
        debounceTimer = setTimeout(() => {
          reconcile()
        }, 60)
    };
  for (let eventName of ["input", "change", "click", "focusout"])
    document.addEventListener(
      eventName,
      scheduleReconcile,
      { capture: true, signal: abortController.signal }
    );
  let isFieldNode = node => node instanceof Element
      && (!!node.closest(ASHBY_DOM_FIELD_SELECTOR)
        || node.matches(ASHBY_DOM_FIELD_SELECTOR)
        || !!node.querySelector(ASHBY_DOM_FIELD_SELECTOR)),
    observer = new MutationObserver(mutations => {
      mutations.some(mutation => isFieldNode(mutation.target) || [...mutation.addedNodes, ...mutation.removedNodes].some(isFieldNode))
        && scheduleReconcile()
    });
  return observer.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["checked", "selected", "aria-pressed", "aria-invalid", "aria-expanded", "class"]
  }),
    () => {
      isStopped = true,
        clearTimeout(debounceTimer),
        abortController.abort(),
        observer.disconnect()
    }
}
