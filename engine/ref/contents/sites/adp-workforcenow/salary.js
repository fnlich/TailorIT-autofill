var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function getAdpSalaryControls(container) {
  let currencySelect = Array.from(container.querySelectorAll("sdf-select-simple, [role='combobox']"))
    .find(candidate => /^select currency type$/i.test(candidate.getAttribute("aria-label")?.trim() || ""));
  if (!currencySelect) return null;
  let labelElement = container.querySelector(".question-label-container label.qLabel")
    || container.querySelector(".question-label-container, .qLabel");
  if (!labelElement) return null;
  let amountInputId = labelElement.getAttribute("for") || "desiredSalaryId",
    amountInput = Array.from(container.querySelectorAll("input"))
      .find(input => input.id === amountInputId && input !== currencySelect);
  if (!amountInput) return null;
  let labelClone = labelElement.cloneNode(true);
  labelClone.querySelectorAll(".mdf-required-indicator, .required-indicator")
    .forEach(indicator => indicator.remove());
  let labelText = labelClone.textContent?.replace(/\*+/g, "").replace(/\s+/g, " ").trim() || "";
  return labelText
    ? {
      amount: amountInput,
      currency: currencySelect,
      label: labelElement,
      amountLabel: labelText,
      currencyLabel: `${labelText} - Select currency type [${currencySelect.id || amountInput.id}]`,
      required: labelElement.classList.contains("required")
        || !!labelElement.querySelector(".mdf-required-indicator, .required-indicator")
        || amountInput.hasAttribute("required")
        || "true" === amountInput.getAttribute("aria-required")
    }
    : null
}
function isAdpControlUsable(element, allowSelfInvalid = false) {
  if (!element.isConnected || element.validity?.valid === false) return false;
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement)
    if (ancestor.disabled
      || ancestor.hasAttribute("disabled")
      || "true" === ancestor.getAttribute("aria-disabled")
      || "true" === ancestor.getAttribute("aria-invalid") && !(allowSelfInvalid && ancestor === element))
      return false;
  return !element.matches?.(":disabled")
}
function readSelectValueText(value) {
  if ("string" == typeof value) return value;
  if (!value || "object" != typeof value || Array.isArray(value)) return "";
  let record = value;
  return [record.label, record.name].find(text => "string" == typeof text && !!text.trim()) || ""
}
function readCurrencyValue(currency, requireUsable) {
  if (requireUsable && !isAdpControlUsable(currency)) return "";
  let sdfSelect = currency.closest("sdf-select-simple"),
    selectRoot = sdfSelect?.shadowRoot || sdfSelect,
    candidateTexts = [];
  if (sdfSelect) {
    candidateTexts.push(readSelectValueText(sdfSelect.value));
    let trigger = selectRoot?.querySelector('input[role="combobox"], [role="button"][aria-expanded], input, button');
    if (requireUsable && trigger && !isAdpControlUsable(trigger)) return "";
    trigger?.readOnly && candidateTexts.push(trigger.value || "")
  }
  let selectContainer = sdfSelect || currency.closest(".MDFSelectBox, .MDFSelectBox__control, .MDFSelectBox__value-container") || currency;
  for (let searchRoot of new Set([selectContainer, selectRoot].filter(root => null !== root)))
    for (let selectedNode of searchRoot.querySelectorAll('#selected-label, [part="selected-label"], .MDFSelectBox__single-value, .single-value, [aria-selected="true"], [selected]'))
      "false" !== selectedNode.getAttribute("selected")
        && (!requireUsable || isAdpControlUsable(selectedNode))
        && candidateTexts.push(selectedNode.textContent?.trim() || selectedNode.getAttribute("value") || "");
  return candidateTexts.map(candidateText => candidateText.trim())
      .find(trimmedText => trimmedText && !/^(?:(?:please\s+)?(?:select|choose)(?:\s+.*)?[.\u2026]*|\[object Object\])$/i.test(trimmedText))
    || ""
}
function readAdpSalaryCurrency(currency) {
  return readCurrencyValue(currency, true)
}
function reconcileAdpSalaryProgress(rules, progressTracker, checkAmountCommitted) {
  let containers = new Set(rules.map(rule => rule.$input instanceof HTMLElement ? rule.$input.closest(".additional-question, .qMainDiv") : null));
  for (let container of containers) {
    if (!container) continue;
    let salaryControls = getAdpSalaryControls(container);
    if (!salaryControls) continue;
    let amountRule = rules.find(candidateRule => candidateRule.$input === salaryControls.amount),
      currencyRule = rules.find(otherRule => otherRule.$input === salaryControls.currency);
    if (!amountRule || !currencyRule) continue;
    let isRequired = amountRule.required
      || currencyRule.required
      || !!salaryControls.amount.value.trim()
      || !!readCurrencyValue(salaryControls.currency, false);
    for (let salaryRule of [amountRule, currencyRule])
      progressTracker.replaceFieldRequiredStatus({ ...salaryRule, required: isRequired });
    let amountCommitted = checkAmountCommitted?.(salaryControls.amount);
    false !== amountCommitted
        && salaryControls.amount.value.trim()
        && isAdpControlUsable(salaryControls.amount, true === amountCommitted)
        && !salaryControls.amount.readOnly
        && "true" !== salaryControls.amount.getAttribute("aria-readonly")
      || progressTracker.updateMissedProgress(salaryControls.amountLabel),
      readAdpSalaryCurrency(salaryControls.currency)
        ? progressTracker.updateFilledProgress(salaryControls.currencyLabel)
        : progressTracker.updateMissedProgress(salaryControls.currencyLabel)
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getAdpSalaryControls", () => getAdpSalaryControls),
  parcelHelpers.export(exports, "readAdpSalaryCurrency", () => readAdpSalaryCurrency),
  parcelHelpers.export(exports, "reconcileAdpSalaryProgress", () => reconcileAdpSalaryProgress)
