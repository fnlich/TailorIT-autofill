export function getAdpSalaryControls(container) {
  const currencySelect = Array.from(container.querySelectorAll("sdf-select-simple, [role='combobox']")).find(candidate => /^select currency type$/i.test(candidate.getAttribute("aria-label")?.trim() || ""));
  if (!currencySelect) return null;
  const labelElement = container.querySelector(".question-label-container label.qLabel") || container.querySelector(".question-label-container, .qLabel");
  if (!labelElement) return null;
  const amountInputId = labelElement.getAttribute("for") || "desiredSalaryId";
  const amountInput = Array.from(container.querySelectorAll("input")).find(input => input.id === amountInputId && input !== currencySelect);
  if (!amountInput) return null;
  const labelClone = labelElement.cloneNode(true);
  labelClone.querySelectorAll(".mdf-required-indicator, .required-indicator").forEach(indicator => indicator.remove());
  const labelText = labelClone.textContent?.replace(/\*+/g, "").replace(/\s+/g, " ").trim() || "";
  return labelText ? {
    amount: amountInput,
    currency: currencySelect,
    label: labelElement,
    amountLabel: labelText,
    currencyLabel: `${labelText} - Select currency type [${currencySelect.id || amountInput.id}]`,
    required: labelElement.classList.contains("required") || !!labelElement.querySelector(".mdf-required-indicator, .required-indicator") || amountInput.hasAttribute("required") || amountInput.getAttribute("aria-required") === "true"
  } : null;
}
function isAdpControlUsable(element, allowSelfInvalid = false) {
  if (!element.isConnected || element.validity?.valid === false) return false;
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) if (ancestor.disabled || ancestor.hasAttribute("disabled") || ancestor.getAttribute("aria-disabled") === "true" || ancestor.getAttribute("aria-invalid") === "true" && !(allowSelfInvalid && ancestor === element)) return false;
  return !element.matches?.(":disabled");
}
function readSelectValueText(value) {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  const record = value;
  return [record.label, record.name].find(text => typeof text === "string" && !!text.trim()) || "";
}
function readCurrencyValue(currency, requireUsable) {
  if (requireUsable && !isAdpControlUsable(currency)) return "";
  const sdfSelect = currency.closest("sdf-select-simple");
  const selectRoot = sdfSelect?.shadowRoot || sdfSelect;
  const candidateTexts = [];
  if (sdfSelect) {
    candidateTexts.push(readSelectValueText(sdfSelect.value));
    const trigger = selectRoot?.querySelector('input[role="combobox"], [role="button"][aria-expanded], input, button');
    if (requireUsable && trigger && !isAdpControlUsable(trigger)) return "";
    if (trigger?.readOnly) candidateTexts.push(trigger.value || "");
  }
  const selectContainer = sdfSelect || currency.closest(".MDFSelectBox, .MDFSelectBox__control, .MDFSelectBox__value-container") || currency;
  for (const searchRoot of new Set([selectContainer, selectRoot].filter(root => root !== null))) for (const selectedNode of searchRoot.querySelectorAll('#selected-label, [part="selected-label"], .MDFSelectBox__single-value, .single-value, [aria-selected="true"], [selected]')) if (selectedNode.getAttribute("selected") !== "false" && (!requireUsable || isAdpControlUsable(selectedNode))) candidateTexts.push(selectedNode.textContent?.trim() || selectedNode.getAttribute("value") || "");
  return candidateTexts.map(candidateText => candidateText.trim()).find(trimmedText => trimmedText && !/^(?:(?:please\s+)?(?:select|choose)(?:\s+.*)?[.\u2026]*|\[object Object\])$/i.test(trimmedText)) || "";
}
export function readAdpSalaryCurrency(currency) {
  return readCurrencyValue(currency, true);
}
export function reconcileAdpSalaryProgress(rules, progressTracker, checkAmountCommitted) {
  const containers = new Set(rules.map(rule => rule.$input instanceof HTMLElement ? rule.$input.closest(".additional-question, .qMainDiv") : null));
  for (const container of containers) {
    if (!container) continue;
    const salaryControls = getAdpSalaryControls(container);
    if (!salaryControls) continue;
    const amountRule = rules.find(candidateRule => candidateRule.$input === salaryControls.amount);
    const currencyRule = rules.find(otherRule => otherRule.$input === salaryControls.currency);
    if (!amountRule || !currencyRule) continue;
    const isRequired = amountRule.required || currencyRule.required || !!salaryControls.amount.value.trim() || !!readCurrencyValue(salaryControls.currency, false);
    for (const salaryRule of [amountRule, currencyRule]) progressTracker.replaceFieldRequiredStatus({
      ...salaryRule,
      required: isRequired
    });
    const amountCommitted = checkAmountCommitted?.(salaryControls.amount);
    if (!(amountCommitted !== false && salaryControls.amount.value.trim() && isAdpControlUsable(salaryControls.amount, amountCommitted === true) && !salaryControls.amount.readOnly && salaryControls.amount.getAttribute("aria-readonly") !== "true")) progressTracker.updateMissedProgress(salaryControls.amountLabel);
    if (readAdpSalaryCurrency(salaryControls.currency)) progressTracker.updateFilledProgress(salaryControls.currencyLabel);else progressTracker.updateMissedProgress(salaryControls.currencyLabel);
  }
}
