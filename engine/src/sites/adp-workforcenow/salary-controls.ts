import { isAdpInputAccepted } from "./field-validation";
import { getAdpSalaryControls, readAdpSalaryCurrency } from "./salary";
const cleanLabelText = text => (text || "").replace(/\*+/g, "").replace(/\s+/g, " ").trim();
export function allowsAdpSalaryUsdDefault(group) {
  return ["what is your desired salary?", "desired salary"].includes(cleanLabelText(group.label).toLowerCase());
}
function isElementVisible(element) {
  if (!element.isConnected) return false;
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) {
    if (ancestor.hidden || ancestor.getAttribute("aria-hidden") === "true") return false;
    const style = window.getComputedStyle(ancestor);
    if (style.display === "none" || style.visibility === "hidden") return false;
  }
  return element.getClientRects().length > 0;
}
export function getAdpDesiredSalaryGroups() {
  if (typeof document === "undefined" || typeof document.querySelectorAll !== "function") return [];
  const groups = [];
  for (const container of document.querySelectorAll(".qMainDiv, .additional-question")) {
    if (!isElementVisible(container)) continue;
    const labelElement = container.querySelector(".question-label-container label.qLabel, .question-label-container, .qLabel");
    const labelText = cleanLabelText(labelElement?.textContent);
    if (!labelElement || !labelText) continue;
    const isOwnedByContainer = candidate => candidate.closest(".qMainDiv, .additional-question") === container;
    const labelFor = labelElement.getAttribute("for");
    const labelTarget = labelFor ? document.getElementById(labelFor) : null;
    const amountInputs = labelTarget instanceof HTMLInputElement && isOwnedByContainer(labelTarget) ? [labelTarget] : Array.from(container.querySelectorAll('input[type="text"], input[type="number"]')).filter(input => isOwnedByContainer(input) && input.getAttribute("role") !== "combobox");
    if (amountInputs.length !== 1 || amountInputs[0].getAttribute("role") === "combobox") continue;
    const amountInput = amountInputs[0] as HTMLInputElement;
    if (!["text", "number"].includes(amountInput.type)) continue;
    const questionIdMatch = amountInput.id.match(/^question_(\d+)$/);
    if (!questionIdMatch && !/\bdesired salary\b/i.test(labelText)) continue;
    const currencyControls = questionIdMatch ? Array.from(container.querySelectorAll('[role="combobox"]')).filter(combobox => isOwnedByContainer(combobox) && combobox.id === `question_currency_type_${questionIdMatch[1]}`) : Array.from(container.querySelectorAll("sdf-select-simple")).filter(sdfSelect => isOwnedByContainer(sdfSelect) && /currency/i.test(sdfSelect.getAttribute("aria-label") || sdfSelect.getAttribute("label") || ""));
    if (currencyControls.length) groups.push({
      container,
      label: labelText,
      amount: amountInput,
      currency: currencyControls.length === 1 ? currencyControls[0] : null,
      ambiguousCurrency: currencyControls.length !== 1,
      questionCurrency: !!questionIdMatch
    });
  }
  return groups;
}
function readCurrencyDisplayValues(group) {
  const currency = group.currency;
  if (!currency?.isConnected || group.ambiguousCurrency) return [];
  const isSdfSelect = currency.tagName === "SDF-SELECT-SIMPLE";
  const currencyRoot = isSdfSelect ? currency.shadowRoot || currency : currency.closest(".MDFSelectBox__control");
  if (!currencyRoot || !isSdfSelect && currencyRoot.closest(".qMainDiv, .additional-question") !== group.container) return [];
  const selectedLabels = Array.from(currencyRoot.querySelectorAll(isSdfSelect ? '#selected-label, [part="selected-label"], [aria-selected="true"], .MDFSelectBox__single-value, .single-value' : ".MDFSelectBox__single-value, .single-value")).map(labelNode => cleanLabelText(labelNode.textContent)).filter(selectedText => selectedText && !/^(?:please\s+)?(?:select|choose)(?:\s+.*)?[.\u2026]*$/i.test(selectedText));
  return Array.from(new Set(selectedLabels));
}
export function hasAdpSalaryCurrencySelection(group) {
  return readCurrencyDisplayValues(group).length > 0;
}
function readAdpSalaryCurrency2(group) {
  const currencyValues = readCurrencyDisplayValues(group);
  return currencyValues.length === 1 ? currencyValues[0] : "";
}
export function isAdpSalaryCurrencyCommitted(group) {
  const salaryControls = getAdpSalaryControls(group.container);
  return salaryControls && salaryControls.amount === group.amount && salaryControls.currency === group.currency ? !!readAdpSalaryCurrency(salaryControls.currency) : group.currency?.getAttribute("aria-invalid") !== "true" && !!readAdpSalaryCurrency2(group);
}
export function getAdpDesiredSalaryCompletion(checkAmountCommitted) {
  const completionByLabel = new Map();
  for (const group of getAdpDesiredSalaryGroups()) {
    const numericAmount = group.amount.value.trim().replace(/[^\d.-]/g, "");
    const amountCommitted = checkAmountCommitted?.(group.amount);
    const isComplete = amountCommitted !== false && !!numericAmount && Number.isFinite(Number(numericAmount)) && isAdpInputAccepted(group.amount) && (group.amount.getAttribute("aria-invalid") !== "true" || amountCommitted === true) && isAdpSalaryCurrencyCommitted(group);
    const labelKey = group.label.toLowerCase();
    const existingCompletion = completionByLabel.get(labelKey);
    completionByLabel.set(labelKey, {
      label: existingCompletion?.label || group.label,
      complete: (existingCompletion?.complete ?? true) && !!isComplete
    });
  }
  return Array.from(completionByLabel.values());
}
export { readAdpSalaryCurrency2 as readAdpSalaryCurrency };
