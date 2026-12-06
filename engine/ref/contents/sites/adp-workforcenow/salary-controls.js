var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "allowsAdpSalaryUsdDefault", () => allowsAdpSalaryUsdDefault),
  parcelHelpers.export(exports, "getAdpDesiredSalaryGroups", () => getAdpDesiredSalaryGroups),
  parcelHelpers.export(
    exports,
    "hasAdpSalaryCurrencySelection",
    () => hasAdpSalaryCurrencySelection
  ),
  parcelHelpers.export(exports, "readAdpSalaryCurrency", () => readAdpSalaryCurrency2),
  parcelHelpers.export(
    exports,
    "isAdpSalaryCurrencyCommitted",
    () => isAdpSalaryCurrencyCommitted
  ),
  parcelHelpers.export(
    exports,
    "getAdpDesiredSalaryCompletion",
    () => getAdpDesiredSalaryCompletion
  );
var _fieldValidation = require("./field-validation"),
  _salary = require("./salary");
let cleanLabelText = text => (text || "").replace(/\*+/g, "").replace(/\s+/g, " ").trim();
function allowsAdpSalaryUsdDefault(group) {
  return ["what is your desired salary?", "desired salary"].includes(cleanLabelText(group.label).toLowerCase())
}
function isElementVisible(element) {
  if (!element.isConnected) return false;
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) {
    if (ancestor.hidden || "true" === ancestor.getAttribute("aria-hidden")) return false;
    let style = window.getComputedStyle(ancestor);
    if ("none" === style.display || "hidden" === style.visibility) return false
  }
  return element.getClientRects().length > 0
}
function getAdpDesiredSalaryGroups() {
  if ("undefined" == typeof document || "function" != typeof document.querySelectorAll) return [];
  let groups = [];
  for (let container of document.querySelectorAll(".qMainDiv, .additional-question")) {
    if (!isElementVisible(container)) continue;
    let labelElement = container.querySelector(".question-label-container label.qLabel, .question-label-container, .qLabel"),
      labelText = cleanLabelText(labelElement?.textContent);
    if (!labelElement || !labelText) continue;
    let isOwnedByContainer = candidate => candidate.closest(".qMainDiv, .additional-question") === container,
      labelFor = labelElement.getAttribute("for"),
      labelTarget = labelFor ? document.getElementById(labelFor) : null,
      amountInputs = labelTarget instanceof HTMLInputElement && isOwnedByContainer(labelTarget)
        ? [labelTarget]
        : Array.from(container.querySelectorAll('input[type="text"], input[type="number"]'))
          .filter(input => isOwnedByContainer(input) && "combobox" !== input.getAttribute("role"));
    if (1 !== amountInputs.length || "combobox" === amountInputs[0].getAttribute("role")) continue;
    let amountInput = amountInputs[0];
    if (!["text", "number"].includes(amountInput.type)) continue;
    let questionIdMatch = amountInput.id.match(/^question_(\d+)$/);
    if (!questionIdMatch && !/\bdesired salary\b/i.test(labelText)) continue;
    let currencyControls = questionIdMatch
      ? Array.from(container.querySelectorAll('[role="combobox"]'))
        .filter(combobox => isOwnedByContainer(combobox) && combobox.id === `question_currency_type_${questionIdMatch[1]}`)
      : Array.from(container.querySelectorAll("sdf-select-simple"))
        .filter(sdfSelect => isOwnedByContainer(sdfSelect)
          && /currency/i.test(sdfSelect.getAttribute("aria-label") || sdfSelect.getAttribute("label") || ""));
    currencyControls.length
      && groups.push({
        container: container,
        label: labelText,
        amount: amountInput,
        currency: 1 === currencyControls.length ? currencyControls[0] : null,
        ambiguousCurrency: 1 !== currencyControls.length,
        questionCurrency: !!questionIdMatch
      })
  }
  return groups
}
function readCurrencyDisplayValues(group) {
  let currency = group.currency;
  if (!currency?.isConnected || group.ambiguousCurrency) return [];
  let isSdfSelect = "SDF-SELECT-SIMPLE" === currency.tagName,
    currencyRoot = isSdfSelect ? currency.shadowRoot || currency : currency.closest(".MDFSelectBox__control");
  if (!currencyRoot || !isSdfSelect && currencyRoot.closest(".qMainDiv, .additional-question") !== group.container) return [];
  let selectedLabels = Array
    .from(currencyRoot.querySelectorAll(isSdfSelect
      ? '#selected-label, [part="selected-label"], [aria-selected="true"], .MDFSelectBox__single-value, .single-value'
      : ".MDFSelectBox__single-value, .single-value"))
    .map(labelNode => cleanLabelText(labelNode.textContent))
    .filter(selectedText => selectedText && !/^(?:please\s+)?(?:select|choose)(?:\s+.*)?[.\u2026]*$/i.test(selectedText));
  return Array.from(new Set(selectedLabels))
}
function hasAdpSalaryCurrencySelection(group) {
  return readCurrencyDisplayValues(group).length > 0
}
function readAdpSalaryCurrency2(group) {
  let currencyValues = readCurrencyDisplayValues(group);
  return 1 === currencyValues.length ? currencyValues[0] : ""
}
function isAdpSalaryCurrencyCommitted(group) {
  let salaryControls = (0, _salary.getAdpSalaryControls)(group.container);
  return salaryControls && salaryControls.amount === group.amount && salaryControls.currency === group.currency
    ? !!(0, _salary.readAdpSalaryCurrency)(salaryControls.currency)
    : group.currency?.getAttribute("aria-invalid") !== "true" && !!readAdpSalaryCurrency2(group)
}
function getAdpDesiredSalaryCompletion(checkAmountCommitted) {
  let completionByLabel = new Map;
  for (let group of getAdpDesiredSalaryGroups()) {
    let numericAmount = group.amount.value.trim().replace(/[^\d.-]/g, ""),
      amountCommitted = checkAmountCommitted?.(group.amount),
      isComplete = false !== amountCommitted
        && !!numericAmount
        && Number.isFinite(Number(numericAmount))
        && (0, _fieldValidation.isAdpInputAccepted)(group.amount)
        && ("true" !== group.amount.getAttribute("aria-invalid") || true === amountCommitted)
        && isAdpSalaryCurrencyCommitted(group),
      labelKey = group.label.toLowerCase(),
      existingCompletion = completionByLabel.get(labelKey);
    completionByLabel.set(labelKey, {
      label: existingCompletion?.label || group.label,
      complete: (existingCompletion?.complete ?? true) && !!isComplete
    })
  }
  return Array.from(completionByLabel.values())
}
