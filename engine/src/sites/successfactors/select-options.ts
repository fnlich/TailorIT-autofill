function isSelectableOptionText(text) {
  const normalizedText = text.replace(/\s+/g, " ").trim().toLowerCase();
  return normalizedText !== "" && normalizedText !== "no selection";
}
export function getSuccessFactorsComboboxOptionText(item) {
  return item.querySelector("a")?.textContent?.trim() || item.textContent?.trim() || "";
}
export function getSuccessFactorsComboboxItems(listbox) {
  if (!listbox) return [];
  const listSelectContainer = listbox.id ? listbox.closest?.(".sf-combo-listselect") : null;
  const matchingListboxes = listSelectContainer ? Array.from(listSelectContainer.querySelectorAll('ul[role="listbox"]')).filter(candidateList => candidateList.id === listbox.id) : [listbox];
  const listboxes = matchingListboxes.length ? matchingListboxes : [listbox];
  return listboxes.flatMap(list => Array.from(list.querySelectorAll("li"))).filter(item => isSelectableOptionText(getSuccessFactorsComboboxOptionText(item)));
}
export function getSuccessFactorsOwnedComboboxList(input) {
  const ownerDoc = input.ownerDocument || document;
  const listboxId = input.getAttribute("aria-owns") || input.getAttribute("aria-controls");
  if (input.isConnected !== true || input.tagName !== "INPUT" || input.getAttribute("role") !== "combobox" || !listboxId || typeof ownerDoc.querySelectorAll !== "function") return null;
  const elementsWithId = Array.from(ownerDoc.querySelectorAll("[id]"));
  if (input.id && (ownerDoc.getElementById(input.id) !== input || elementsWithId.filter(element => element.id === input.id).length !== 1)) return null;
  const owningInputs = Array.from(ownerDoc.querySelectorAll("input[aria-owns], input[aria-controls]")).filter(candidateInput => (candidateInput.getAttribute("aria-owns") || candidateInput.getAttribute("aria-controls")) === listboxId);
  if (owningInputs.length !== 1 || owningInputs[0] !== input) return null;
  const listbox = ownerDoc.getElementById(listboxId);
  const sameIdElements = elementsWithId.filter(element => element.id === listboxId);
  if (!listbox || !sameIdElements.length || !sameIdElements.includes(listbox) || sameIdElements.some(element => element.isConnected !== true || element.ownerDocument !== ownerDoc || element.tagName !== "UL" || element.getAttribute("role") !== "listbox")) return null;
  const listSelectContainer = listbox.closest(".sf-combo-listselect");
  return listSelectContainer && (listSelectContainer.isConnected !== true || listSelectContainer.ownerDocument !== ownerDoc) || sameIdElements.length > 1 && (!listSelectContainer || sameIdElements.some(element => element.closest(".sf-combo-listselect") !== listSelectContainer || !listSelectContainer.contains(element))) ? null : listbox;
}
export function getSuccessFactorsNativeOptionText(option) {
  return option.textContent?.trim() || option.value?.trim() || "";
}
export function getSuccessFactorsNativeSelectOptions(select) {
  return Array.from(select.options).filter(option => isSelectableOptionText(getSuccessFactorsNativeOptionText(option)) && !option.disabled && !option.closest("optgroup[disabled]"));
}
