import { SUCCESSFACTORS_FIELD_OWNERS, SUCCESSFACTORS_UI5_STEP, SUCCESSFACTORS_UI5_FORM, SUCCESSFACTORS_UI5_INPUT, SUCCESSFACTORS_UI5_CONTROL } from "../../constants/sites/successfactors";
export { SUCCESSFACTORS_UI5_STEP };
export { SUCCESSFACTORS_UI5_FORM };
export { SUCCESSFACTORS_UI5_INPUT };
export { SUCCESSFACTORS_UI5_CONTROL };
export { SUCCESSFACTORS_FIELD_OWNERS };
export function successFactorsComposedClosest(node, selector) {
  for (let current = node; current;) {
    const match = current.closest?.(selector);
    if (match) return match;
    current = current.getRootNode?.()?.host || null;
  }
  return null;
}
export function getSuccessFactorsUI5Host(element) {
  const host = element.getRootNode?.()?.host;
  return host?.matches?.(SUCCESSFACTORS_UI5_CONTROL) ? host : null;
}
function getCalendarWidgetForm(input) {
  if (input.tagName !== "INPUT") return null;
  const inputHost = input.getRootNode?.()?.host;
  if (!inputHost?.matches?.("ui5-datetime-input-xweb-calendar-widget, ui5-input-xweb-calendar-widget")) return null;
  const datePicker = inputHost.getRootNode?.()?.host;
  if (!datePicker?.matches?.("ui5-date-picker-xweb-calendar-widget")) return null;
  const ownerDoc = input.ownerDocument;
  if ([input, inputHost, datePicker].some(node => node.isConnected !== true || node.ownerDocument !== ownerDoc)) return null;
  const wizardStep = datePicker.closest?.("ui5-wizard-step-xweb-dynamic-content[ui5-wizard-step]");
  if (wizardStep && (wizardStep.isConnected !== true || wizardStep.ownerDocument !== ownerDoc || !wizardStep.matches(SUCCESSFACTORS_UI5_STEP))) return null;
  const form = datePicker.closest?.("form");
  return form?.isConnected === true && form.ownerDocument === ownerDoc ? form : null;
}
export function getSuccessFactorsControlForm(control) {
  const nativeForm = control.closest?.("form");
  if (nativeForm) return nativeForm;
  const calendarForm = getCalendarWidgetForm(control);
  if (calendarForm) return calendarForm;
  if (!getSuccessFactorsUI5Host(control)) return null;
  const ui5Form = successFactorsComposedClosest(control, SUCCESSFACTORS_UI5_FORM);
  const wizardStep = ui5Form?.closest?.(SUCCESSFACTORS_UI5_STEP);
  return wizardStep && wizardStep.isConnected === true ? ui5Form : null;
}
export function getSuccessFactorsControlOwner(control) {
  const form = getSuccessFactorsControlForm(control);
  return form ? successFactorsComposedClosest(control, SUCCESSFACTORS_FIELD_OWNERS) || (getSuccessFactorsUI5Host(control) ? form.closest(SUCCESSFACTORS_UI5_STEP) : null) || form : null;
}
