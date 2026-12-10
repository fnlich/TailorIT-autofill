import { PAY_BASIS_OPTION } from "../../constants/sites/adp-workforcenow";
function readSalaryParts(container) {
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
    currencySelect,
    labelElement,
    amountInput,
    labelText
  } : null;
}
/** Whether another salary block of the page reads the same title: only then does the currency's label name its select,
 *  as the reference's always did, to tell the two apart. */
function hasSalaryTitleTwin(container, labelText) {
  const doc = container.ownerDocument;
  if (!doc) return false;
  const title = labelText.toLowerCase();
  return Array.from(doc.querySelectorAll(".additional-question, .qMainDiv")).some(other => other !== container && !other.contains(container) && !container.contains(other) && readSalaryParts(other)?.labelText.toLowerCase() === title);
}
/** The block's pay basis: its one group of radio buttons whose every button names a pay period, else null. */
function getAdpPayBasisGroup(container) {
  for (const group of Array.from(container.querySelectorAll("sdf-radio-group"))) {
    if (group.closest(".additional-question, .qMainDiv") !== container) continue;
    const options = Array.from(group.querySelectorAll("sdf-radio-button")).map(button => (button.getAttribute("label") || button.getAttribute("value") || "").trim());
    if (options.length >= 2 && options.every(option => PAY_BASIS_OPTION.test(option))) return {
      group,
      options
    };
  }
  return null;
}
/** Whether a pay basis button is chosen (the reference's isRadioChecked, operations.ts). */
function isPayBasisButtonChosen(button) {
  const radioInput = button.querySelector('input[type="radio"]');
  return radioInput ? radioInput.checked : button.getAttribute("aria-checked") === "true" || button.checked === true;
}
function isAdpPayBasisChosen(group) {
  return Array.from(group.querySelectorAll("sdf-radio-button")).some(isPayBasisButtonChosen);
}
// 2026-12-09 (TailorIT, engine/README.md "Changes since v4.0"; the owner: "currency type is not applied automatically
// on adp ... fix it too"):
// - the currency's label is the block's title and the select's own words, "<title> - Select currency type", as
//   TailorIT's scan names the same select (src/adapters/adp labelFor and labelSuffix), so the panel's row is the page's;
//   the reference added the select's id ("[add_info_select_box]") to tell two blocks of one title apart, and still does
//   where two blocks share it;
// - the block's pay basis (Annually | Hourly) is a field of its own, "<title> pay basis", which the worker answers
//   before the amount is asked in it (src/background/engine/answerer.ts), where the reference clicked Annually blindly.
export function getAdpSalaryControls(container) {
  const parts = readSalaryParts(container);
  if (!parts) return null;
  const {
    currencySelect,
    labelElement,
    amountInput,
    labelText
  } = parts;
  const basis = getAdpPayBasisGroup(container);
  return {
    amount: amountInput,
    currency: currencySelect,
    label: labelElement,
    amountLabel: labelText,
    currencyLabel: hasSalaryTitleTwin(container, labelText) ? `${labelText} - Select currency type [${currencySelect.id || amountInput.id}]` : `${labelText} - Select currency type`,
    basis: basis?.group ?? null,
    basisOptions: basis?.options ?? [],
    basisLabel: `${labelText} pay basis`,
    required: labelElement.classList.contains("required") || !!labelElement.querySelector(".mdf-required-indicator, .required-indicator") || amountInput.hasAttribute("required") || amountInput.getAttribute("aria-required") === "true"
  };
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
    // 2026-12-09 (TailorIT): the pay basis is a field of the block too (getAdpSalaryControls).
    const basisRule = salaryControls.basis ? rules.find(otherRule => otherRule.$radioParent === salaryControls.basis) : undefined;
    const isRequired = amountRule.required || currencyRule.required || !!salaryControls.amount.value.trim() || !!readCurrencyValue(salaryControls.currency, false);
    for (const salaryRule of [...(basisRule ? [basisRule] : []), amountRule, currencyRule]) progressTracker.replaceFieldRequiredStatus({
      ...salaryRule,
      required: isRequired
    });
    const amountCommitted = checkAmountCommitted?.(salaryControls.amount);
    if (!(amountCommitted !== false && salaryControls.amount.value.trim() && isAdpControlUsable(salaryControls.amount, amountCommitted === true) && !salaryControls.amount.readOnly && salaryControls.amount.getAttribute("aria-readonly") !== "true")) progressTracker.updateMissedProgress(salaryControls.amountLabel);
    if (readAdpSalaryCurrency(salaryControls.currency)) progressTracker.updateFilledProgress(salaryControls.currencyLabel);else progressTracker.updateMissedProgress(salaryControls.currencyLabel);
    if (basisRule) if (isAdpPayBasisChosen(salaryControls.basis)) progressTracker.updateFilledProgress(basisRule.label);else progressTracker.updateMissedProgress(basisRule.label);
  }
}
