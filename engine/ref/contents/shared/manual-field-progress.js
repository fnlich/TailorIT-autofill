var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "bindManualFieldProgress", () => bindManualFieldProgress);
var _enums = require("~core/enums"),
  _fieldLabel = require("~utils/fieldLabel");
function getFieldElements(field) {
  let input = field.$input,
    elements = [...Array.isArray(input) ? input : input ? [input] : [], ...field.$checkboxs ?? []].filter(element => element instanceof HTMLElement);
  if (field.type === _enums.FIELD_TYPE.RADIOGROUP)
    for (let radio of [...elements])
      radio instanceof HTMLInputElement
        && "radio" === radio.type
        && radio.name
        && elements.push(...Array.from(radio.ownerDocument.querySelectorAll('input[type="radio"]'))
          .filter(candidate => candidate.name === radio.name && candidate.form === radio.form));
  return [...new Set(elements)]
}
function hasElementValue(element) {
  if ("INPUT" === element.tagName) {
    let inputElement = element;
    return "checkbox" === inputElement.type || "radio" === inputElement.type
      ? inputElement.checked
      : "file" === inputElement.type ? !!inputElement.files?.length : !!inputElement.value.trim()
  }
  return "TEXTAREA" === element.tagName
    || "SELECT" === element.tagName
    || "BUTTON" === element.tagName && "listbox" === element.getAttribute("aria-haspopup")
    ? !!element.value.trim()
    : "true" === element.getAttribute("aria-selected") || !!element.getAttribute("data-value")
}
function bindManualFieldProgress(fields, progressTracker, options = {}) {
  let refreshTimer;
  if ("undefined" == typeof document || "function" != typeof document.addEventListener)
    return () => {};
  let abortController = new AbortController,
    scheduleProgressRefresh = () => {
      options.onProgressRefresh
        && !abortController.signal.aborted
        && (clearTimeout(refreshTimer),
          refreshTimer = setTimeout(() => {
            abortController.signal.aborted || options.onProgressRefresh?.()
          }, 0))
    },
    nativeSelectFields = options.hasCommittedNativeSelectValue
      ? fields.filter(field => getFieldElements(field).some(element => "SELECT" === element.tagName))
      : [],
    shouldPublishFieldProgress = field => options.shouldPublishFieldProgress?.(field) !== false,
    syncNativeSelectProgress = field => {
      if (!shouldPublishFieldProgress(field)) return;
      let normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(field.label);
      if (!progressTracker.fieldStatus.fieldRequiredStatus.some(status => (0, _fieldLabel.normalizeFieldLabel)(status.label) === normalizedLabel))
        return;
      let selectElements = getFieldElements(field).filter(element => "SELECT" === element.tagName && element.isConnected);
      if (!selectElements.length) return;
      let hasValue = selectElements.some(select => options.hasCommittedNativeSelectValue(select)),
        isMarkedFilled = progressTracker.fieldStatus.filledFields.some(filledLabel => (0, _fieldLabel.normalizeFieldLabel)(filledLabel) === normalizedLabel);
      hasValue !== isMarkedFilled
        && (hasValue ? progressTracker.updateFilledProgress(field.label) : progressTracker.updateMissedProgress(field.label),
          progressTracker.syncProgress())
    },
    nativeSelectObserver = nativeSelectFields.length && "undefined" != typeof MutationObserver
      ? new MutationObserver(() => {
        nativeSelectFields.forEach(syncNativeSelectProgress),
          scheduleProgressRefresh()
      })
      : undefined;
  for (let selectField of nativeSelectFields)
    for (let selectElement of getFieldElements(selectField))
      "SELECT" === selectElement.tagName
        && nativeSelectObserver?.observe(selectElement.parentElement ?? selectElement, {
          subtree: true,
          childList: true,
          characterData: true,
          attributes: true,
          attributeFilter: ["selected", "value", "disabled"]
        });
  nativeSelectFields.forEach(syncNativeSelectProgress),
    scheduleProgressRefresh();
  let getNativeValueSnapshot = () => JSON.stringify(fields.flatMap(field => getFieldElements(field)
      .flatMap(element => {
        let liveElement = element.isConnected ? element : element.id ? element.ownerDocument.getElementById(element.id) : null;
        if (!liveElement) return [];
        let controls = liveElement.matches("input,select,textarea")
          ? [liveElement]
          : Array.from(liveElement.querySelectorAll("input,select,textarea"));
        return controls.map(control => {
          let formControl = control;
          return [
            formControl.id,
            formControl.value,
            formControl.checked,
            formControl.disabled,
            formControl.validity?.valid,
            formControl.getAttribute("aria-invalid"),
            formControl.getClientRects().length > 0,
            getComputedStyle(formControl).visibility
          ]
        })
      }))),
    lastNativeValueSnapshot = options.observeNativeValueChanges ? getNativeValueSnapshot() : "",
    nativeValuePollTimer = options.observeNativeValueChanges && options.onProgressRefresh
      ? setInterval(
        () => {
          if ("hidden" === document.visibilityState || abortController.signal.aborted) return;
          let snapshot = getNativeValueSnapshot();
          snapshot !== lastNativeValueSnapshot && (lastNativeValueSnapshot = snapshot, scheduleProgressRefresh())
        },
        750
      )
      : undefined,
    checkboxFields = options.hasCommittedCheckboxValue
      ? fields.filter(field => field.type === _enums.FIELD_TYPE.CHECKBOX && options.hasCommittedCheckboxValue?.(field) !== undefined)
      : [],
    checkboxObserver = checkboxFields.length && "undefined" != typeof MutationObserver
      ? new MutationObserver(() => {
        for (let checkboxField of checkboxFields) {
          if (!shouldPublishFieldProgress(checkboxField)) {
            scheduleProgressRefresh();
            continue
          }
          let normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(checkboxField.label);
          if (!normalizedLabel
            || !progressTracker.fieldStatus.fieldRequiredStatus.some(status => (0, _fieldLabel.normalizeFieldLabel)(status.label) === normalizedLabel))
            continue;
          let hasValue = options.hasCommittedCheckboxValue?.(checkboxField);
          if (undefined === hasValue) continue;
          let isMarkedFilled = progressTracker.fieldStatus.filledFields.some(filledLabel => (0, _fieldLabel.normalizeFieldLabel)(filledLabel) === normalizedLabel);
          hasValue !== isMarkedFilled
            && (hasValue
              ? progressTracker.updateFilledProgress(checkboxField.label)
              : progressTracker.updateMissedProgress(checkboxField.label),
              progressTracker.syncProgress())
        }
      })
      : undefined;
  if (checkboxObserver) {
    let observedRoots = new Set;
    for (let checkboxField of checkboxFields)
      for (let checkboxElement of getFieldElements(checkboxField))
        for (let ancestor of [
          checkboxElement,
          checkboxElement.parentElement,
          checkboxElement.parentElement?.parentElement,
          checkboxElement.closest("label")
        ])
          ancestor
            && ancestor !== document.body
            && ancestor !== document.documentElement
            && !["FORM", "MAIN", "BODY", "HTML"].includes(ancestor.tagName)
            && observedRoots.add(ancestor);
    for (let observedRoot of observedRoots)
      checkboxObserver.observe(observedRoot, {
        attributes: true,
        attributeFilter: ["aria-checked", "class", "data-ti-workday-forced-checkbox"],
        childList: true,
        subtree: true
      })
  }
  let committedValueRoots = new Map;
  if (options.hasCommittedValue) {
    for (let field of fields)
      if (options.getCommittedValueRoot) {
        let valueRoot = options.getCommittedValueRoot(field);
        valueRoot && committedValueRoots.set(field, [valueRoot])
      } else if (field.type === _enums.FIELD_TYPE.SELECT || field.type === _enums.FIELD_TYPE.SEARCH) {
        let fieldElements = getFieldElements(field);
        fieldElements.some(element => "SELECT" !== element.tagName) && committedValueRoots.set(field, fieldElements)
      }
  }
  let committedValueObserver = committedValueRoots.size && "undefined" != typeof MutationObserver
    ? new MutationObserver(() => {
      for (let[field, roots]of committedValueRoots) {
        if (!shouldPublishFieldProgress(field)) {
          scheduleProgressRefresh();
          continue
        }
        if (!roots.some(root => root.isConnected)) continue;
        let normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(field.label);
        if (!normalizedLabel
          || !progressTracker.fieldStatus.fieldRequiredStatus.some(status => (0, _fieldLabel.normalizeFieldLabel)(status.label) === normalizedLabel))
          continue;
        let hasValue = options.hasCommittedValue?.(field);
        if (undefined === hasValue) continue;
        let isMarkedFilled = progressTracker.fieldStatus.filledFields.some(filledLabel => (0, _fieldLabel.normalizeFieldLabel)(filledLabel) === normalizedLabel);
        hasValue !== isMarkedFilled
          && (hasValue ? progressTracker.updateFilledProgress(field.label) : progressTracker.updateMissedProgress(field.label),
            progressTracker.syncProgress())
      }
    })
    : undefined;
  if (committedValueObserver)
    for (let roots of committedValueRoots.values())
      for (let root of roots)
        committedValueObserver.observe(root, { childList: true, subtree: true, characterData: true });
  let handleFieldEvent = event => {
    if (!(event.target instanceof HTMLElement)) return;
    let target = event.target,
      matchedFields = fields.filter(candidateField => {
        let field = candidateField;
        if (field.type === _enums.FIELD_TYPE.SEARCH || field.type === _enums.FIELD_TYPE.ASHBY_SEARCH) return false;
        let elements = getFieldElements(field);
        return elements.some(element => element === target
          || element.contains(target)
          || element.id && target.id === element.id
          || element instanceof HTMLInputElement
            && target instanceof HTMLInputElement
            && element.name
            && target.name === element.name
            && element.type === target.type
          || field.$radioParent?.contains(target)
            && target instanceof HTMLInputElement
            && ("radio" === target.type || "checkbox" === target.type)
          || element instanceof HTMLInputElement
            && ("checkbox" === element.type || "radio" === element.type)
            && element.name
            && target instanceof HTMLInputElement
            && target.name === element.name
            && target.type === element.type)
      });
    if (matchedFields.length && scheduleProgressRefresh(),
      !matchedFields.length
        || 1 !== new Set(matchedFields.map(field => (0, _fieldLabel.normalizeFieldLabel)(field.label))).size)
      return;
    let matchedField = matchedFields[0];
    if (matchedFields.some(field => !shouldPublishFieldProgress(field))) return;
    let normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(matchedField.label);
    if (!normalizedLabel
      || !progressTracker.fieldStatus.fieldRequiredStatus.some(status => (0, _fieldLabel.normalizeFieldLabel)(status.label) === normalizedLabel))
      return;
    let isMarkedFilled = progressTracker.fieldStatus.filledFields.some(filledLabel => (0, _fieldLabel.normalizeFieldLabel)(filledLabel) === normalizedLabel),
      fieldElements = getFieldElements(matchedField);
    if (options.hasCommittedNativeSelectValue && fieldElements.some(element => "SELECT" === element.tagName)) {
      syncNativeSelectProgress(matchedField);
      return
    }
    let committedValue = committedValueRoots.has(matchedField) ? options.hasCommittedValue?.(matchedField) : undefined,
      committedCheckboxValue = matchedField.type === _enums.FIELD_TYPE.CHECKBOX ? options.hasCommittedCheckboxValue?.(matchedField) : undefined,
      hasValue = undefined !== committedCheckboxValue
        ? committedCheckboxValue
        : matchedField.type === _enums.FIELD_TYPE.DATE && options.hasCommittedDateValue
          ? options.hasCommittedDateValue(matchedField)
          : committedValue
            ?? (fieldElements.some(element => element.isConnected && hasElementValue(element)) || hasElementValue(target));
    hasValue !== isMarkedFilled
      && (hasValue
        ? progressTracker.updateFilledProgress(matchedField.label)
        : progressTracker.updateMissedProgress(matchedField.label),
        progressTracker.syncProgress())
  };
  return document.addEventListener(
    "input",
    handleFieldEvent,
    { capture: true, signal: abortController.signal }
  ),
    document.addEventListener(
      "change",
      handleFieldEvent,
      { capture: true, signal: abortController.signal }
    ),
    document.addEventListener(
      "click",
      event => {
        if (!(event.target instanceof HTMLElement)) return;
        let option = event.target.closest('[role="option"][data-value]'),
          listbox = option?.closest('[role="listbox"][id]');
        if (!listbox || !option?.getAttribute("data-value")) return;
        let triggerButton = Array.from(document.querySelectorAll('button[aria-haspopup="listbox"][aria-controls]'))
          .find(button => button.getAttribute("aria-controls") === listbox.id);
        triggerButton && setTimeout(() => handleFieldEvent({ target: triggerButton }), 0)
      },
      { capture: true, signal: abortController.signal }
    ),
    () => {
      abortController.abort(),
        clearTimeout(refreshTimer),
        clearInterval(nativeValuePollTimer),
        nativeSelectObserver?.disconnect(),
        committedValueObserver?.disconnect(),
        checkboxObserver?.disconnect()
    }
}
