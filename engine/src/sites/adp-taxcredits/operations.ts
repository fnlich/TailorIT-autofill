import { getSdfRadioButtonText } from "../adp-myjobs/radio-options";
import { FIELD_TYPE } from "../../constants/core-enums";
import { normalizeDate } from "./date";
import { enabled, hasValue, isChoiceSelected, isObfuscatedSsn } from "./rules";
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
export async function fillField(rule, answer) {
  if (!enabled(rule.$fieldRow)) return false;
  if (hasValue(rule)) return true;
  if (rule.manualOnly) return false;
  const answerValues = (Array.isArray(answer) ? answer : [answer]).filter(item => typeof item === "string" || typeof item === "number").map(item => String(item).trim()).filter(Boolean);
  if (answerValues.length !== 1 || /^(?:unknown|n\s*\/\s*a|not applicable|not provided|null|undefined)$/i.test(answerValues[0])) return false;
  const value = rule.type === FIELD_TYPE.DATE ? normalizeDate(answerValues[0]) : answerValues[0];
  if (!value) return false;
  if (rule.type === FIELD_TYPE.RADIOGROUP) {
    if (rule.$radios?.some(radio => isChoiceSelected(radio))) return false;
    const matchingRadios = rule.$radios?.filter(radio => enabled(radio) && getSdfRadioButtonText(radio).toLowerCase() === value.toLowerCase()) || [];
    if (matchingRadios.length !== 1) return false;
    matchingRadios[0].click();
    for (let attempt = 0; attempt < 20; attempt++) {
      await sleep(50);
      if (hasValue(rule) && isChoiceSelected(matchingRadios[0])) return true;
    }
    return false;
  }
  const input = rule.$input;
  return !(!input?.isConnected || input.disabled || input.readOnly || input.value.trim()) && (!(input.maxLength >= 0) || !(value.length > input.maxLength)) && (await writeTextValue(rule, value)) && input.value === value && hasValue(rule);
}
export async function writeTextValue(rule, value) {
  const input = rule.$input;
  if (!enabled(rule.$fieldRow) || !input?.isConnected || input.disabled || input.readOnly) return false;
  const view = input.ownerDocument.defaultView;
  const prototype = input.tagName === "TEXTAREA" ? view.HTMLTextAreaElement.prototype : view.HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, "value").set.call(input, value);
  input.dispatchEvent(new view.Event("input", {
    bubbles: true,
    composed: true
  }));
  input.dispatchEvent(new view.Event("change", {
    bubbles: true,
    composed: true
  }));
  input.dispatchEvent(new view.FocusEvent("blur", {
    composed: true
  }));
  await sleep(100);
  return !!isObfuscatedSsn(rule) || (rule.screening ? input.value === value && hasValue(rule) : rule.type === FIELD_TYPE.DATE ? normalizeDate(input.value) === value && hasValue(rule) : input.value.replace(/[\s-]/g, "") === value.replace(/[\s-]/g, "") && String(rule.$fieldRow.value ?? "").replace(/[\s-]/g, "") === value.replace(/[\s-]/g, "") && input.validity.valid && !rule.$fieldRow.classList.contains("ng-invalid"));
}
