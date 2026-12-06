var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "SUCCESSFACTORS_UI5_STEP", () => SUCCESSFACTORS_UI5_STEP),
  parcelHelpers.export(exports, "SUCCESSFACTORS_UI5_FORM", () => SUCCESSFACTORS_UI5_FORM),
  parcelHelpers.export(exports, "SUCCESSFACTORS_UI5_INPUT", () => SUCCESSFACTORS_UI5_INPUT),
  parcelHelpers.export(exports, "SUCCESSFACTORS_UI5_CONTROL", () => SUCCESSFACTORS_UI5_CONTROL),
  parcelHelpers.export(
    exports,
    "SUCCESSFACTORS_FIELD_OWNERS",
    () => SUCCESSFACTORS_FIELD_OWNERS
  ),
  parcelHelpers.export(
    exports,
    "successFactorsComposedClosest",
    () => successFactorsComposedClosest
  ),
  parcelHelpers.export(exports, "getSuccessFactorsUI5Host", () => getSuccessFactorsUI5Host),
  parcelHelpers.export(
    exports,
    "getSuccessFactorsControlForm",
    () => getSuccessFactorsControlForm
  ),
  parcelHelpers.export(
    exports,
    "getSuccessFactorsControlOwner",
    () => getSuccessFactorsControlOwner
  );
let SUCCESSFACTORS_UI5_STEP = "ui5-wizard-step-xweb-dynamic-content[ui5-wizard-step][selected]",
  SUCCESSFACTORS_UI5_FORM = 'ui5-form-xweb-dynamic-content[data-testid="form"]',
  SUCCESSFACTORS_UI5_INPUT = "ui5-input-xweb-dynamic-content[ui5-input]",
  SUCCESSFACTORS_UI5_CONTROL = [
    SUCCESSFACTORS_UI5_INPUT, "ui5-textarea-xweb-dynamic-content",
    "ui5-date-picker-xweb-dynamic-content", "ui5-datetime-input-xweb-dynamic-content",
    "ui5-combobox-xweb-dynamic-content", "ui5-select-xweb-dynamic-content"
  ].join(", "),
  SUCCESSFACTORS_FIELD_OWNERS = ".rcmFormSection, .profileUpperLayout, .profileLowerLayout, table#fieldsContainer, #questions";
function successFactorsComposedClosest(node, selector) {
  for (let current = node; current;) {
    let match = current.closest?.(selector);
    if (match) return match;
    current = current.getRootNode?.()?.host || null
  }
  return null
}
function getSuccessFactorsUI5Host(element) {
  let host = element.getRootNode?.()?.host;
  return host?.matches?.(SUCCESSFACTORS_UI5_CONTROL) ? host : null
}
function getCalendarWidgetForm(input) {
  if ("INPUT" !== input.tagName) return null;
  let inputHost = input.getRootNode?.()?.host;
  if (!inputHost?.matches?.("ui5-datetime-input-xweb-calendar-widget, ui5-input-xweb-calendar-widget"))
    return null;
  let datePicker = inputHost.getRootNode?.()?.host;
  if (!datePicker?.matches?.("ui5-date-picker-xweb-calendar-widget")) return null;
  let ownerDoc = input.ownerDocument;
  if ([input, inputHost, datePicker].some(node => true !== node.isConnected || node.ownerDocument !== ownerDoc)) return null;
  let wizardStep = datePicker.closest?.("ui5-wizard-step-xweb-dynamic-content[ui5-wizard-step]");
  if (wizardStep
    && (true !== wizardStep.isConnected
      || wizardStep.ownerDocument !== ownerDoc
      || !wizardStep.matches(SUCCESSFACTORS_UI5_STEP))) return null;
  let form = datePicker.closest?.("form");
  return form?.isConnected === true && form.ownerDocument === ownerDoc ? form : null
}
function getSuccessFactorsControlForm(control) {
  let nativeForm = control.closest?.("form");
  if (nativeForm) return nativeForm;
  let calendarForm = getCalendarWidgetForm(control);
  if (calendarForm) return calendarForm;
  if (!getSuccessFactorsUI5Host(control)) return null;
  let ui5Form = successFactorsComposedClosest(control, SUCCESSFACTORS_UI5_FORM),
    wizardStep = ui5Form?.closest?.(SUCCESSFACTORS_UI5_STEP);
  return wizardStep && true === wizardStep.isConnected ? ui5Form : null
}
function getSuccessFactorsControlOwner(control) {
  let form = getSuccessFactorsControlForm(control);
  return form
    ? successFactorsComposedClosest(control, SUCCESSFACTORS_FIELD_OWNERS)
      || (getSuccessFactorsUI5Host(control) ? form.closest(SUCCESSFACTORS_UI5_STEP) : null)
      || form
    : null
}
