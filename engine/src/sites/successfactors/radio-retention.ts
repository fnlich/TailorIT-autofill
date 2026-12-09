import { getSuccessFactorsControlForm, getSuccessFactorsControlOwner } from "./control-owner";
import { hasSuccessFactorsFieldValidationError } from "./field-validation";
export function isExplicitlyEmptySuccessFactorsRadioAnswer(answer) {
  const isBlankString = value => typeof value === "string" && !value.trim();
  return answer === null || isBlankString(answer) || Array.isArray(answer) && answer.every(isBlankString);
}
export function captureSuccessFactorsRadioSelection(rule, requestRule) {
  const group = rule.$radioParent;
  const ownerDocument = group?.ownerDocument;
  const form = group && getSuccessFactorsControlForm(group);
  const owner = group && getSuccessFactorsControlOwner(group);
  const expectedLabels = requestRule.options;
  if (!group?.isConnected || group !== requestRule.$radioParent || !group.querySelectorAll || !form?.isConnected || !owner?.isConnected || rule.label !== requestRule.label || !expectedLabels?.length || new Set(expectedLabels).size !== expectedLabels.length || group.closest('[hidden], [aria-hidden="true"], [aria-disabled="true"], fieldset[disabled]') || !group.getClientRects().length) return null;
  const radios = Array.from(group.querySelectorAll('input[type="radio"]'));
  if (radios.length !== expectedLabels.length) return null;
  const isCheckboxColumns = group.matches(".checkbox_column_wrapper");
  const groupName = radios[0].name;
  if (!groupName || groupName === "fbclc_searPref") return null;
  const domain = radios.map(radio => {
    const column = isCheckboxColumns ? radio.closest(".checkbox_column") : null;
    const radioLabels = Array.from(radio.labels || []);
    const label = isCheckboxColumns ? column?.querySelector("label")?.textContent?.trim() : radioLabels.length === 1 ? radioLabels[0].textContent?.trim() : radio.getAttribute("aria-label")?.trim();
    const isOwned = isCheckboxColumns ? column?.closest(".checkbox_column_wrapper") === group : radio.closest('[role="radiogroup"]') === group;
    const style = ownerDocument?.defaultView?.getComputedStyle(radio);
    const isAvailable = radio.isConnected && !radio.disabled && !radio.matches(":disabled") && !radio.closest('[hidden], [aria-hidden="true"], [aria-disabled="true"], fieldset[disabled]') && style?.visibility !== "hidden" && style?.visibility !== "collapse" && style?.display !== "none";
    return {
      input: radio,
      label,
      value: radio.value,
      owned: isOwned,
      available: isAvailable
    };
  });
  if (!domain.every((entry, index) => entry.owned && entry.input.name === groupName && entry.label === expectedLabels[index])) return null;
  const checkedEntries = domain.filter(entry => entry.input.checked);
  return checkedEntries.length !== 1 || !checkedEntries[0].available || !checkedEntries[0].input.checkValidity() || hasSuccessFactorsFieldValidationError(checkedEntries[0].input) || hasSuccessFactorsFieldValidationError(group) ? null : {
    group,
    document: ownerDocument,
    form,
    owner,
    href: ownerDocument?.location?.href,
    label: requestRule.label,
    name: groupName,
    domain,
    selected: checkedEntries[0].input
  };
}
export function isSameSuccessFactorsRadioSelection(previous, current) {
  return previous.group === current.group && previous.document === current.document && previous.form === current.form && previous.owner === current.owner && previous.href === current.href && previous.label === current.label && previous.name === current.name && previous.selected === current.selected && previous.domain.length === current.domain.length && previous.domain.every((entry, index) => {
    const currentEntry = current.domain[index];
    return entry.input === currentEntry.input && entry.value === currentEntry.value && entry.label === currentEntry.label && entry.available === currentEntry.available;
  });
}
