var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function isSelectableOptionText(text) {
  let normalizedText = text.replace(/\s+/g, " ").trim().toLowerCase();
  return "" !== normalizedText && "no selection" !== normalizedText
}
function getSuccessFactorsComboboxOptionText(item) {
  return item.querySelector("a")?.textContent?.trim() || item.textContent?.trim() || ""
}
function getSuccessFactorsComboboxItems(listbox) {
  if (!listbox) return [];
  let listSelectContainer = listbox.id ? listbox.closest?.(".sf-combo-listselect") : null,
    matchingListboxes = listSelectContainer
      ? Array.from(listSelectContainer.querySelectorAll('ul[role="listbox"]'))
        .filter(candidateList => candidateList.id === listbox.id)
      : [listbox],
    listboxes = matchingListboxes.length ? matchingListboxes : [listbox];
  return listboxes.flatMap(list => Array.from(list.querySelectorAll("li")))
    .filter(item => isSelectableOptionText(getSuccessFactorsComboboxOptionText(item)))
}
function getSuccessFactorsOwnedComboboxList(input) {
  let ownerDoc = input.ownerDocument || document,
    listboxId = input.getAttribute("aria-owns") || input.getAttribute("aria-controls");
  if (true !== input.isConnected
    || "INPUT" !== input.tagName
    || "combobox" !== input.getAttribute("role")
    || !listboxId
    || "function" != typeof ownerDoc.querySelectorAll)
    return null;
  let elementsWithId = Array.from(ownerDoc.querySelectorAll("[id]"));
  if (input.id
    && (ownerDoc.getElementById(input.id) !== input || 1 !== elementsWithId.filter(element => element.id === input.id).length)) return null;
  let owningInputs = Array.from(ownerDoc.querySelectorAll("input[aria-owns], input[aria-controls]"))
    .filter(candidateInput => (candidateInput.getAttribute("aria-owns") || candidateInput.getAttribute("aria-controls")) === listboxId);
  if (1 !== owningInputs.length || owningInputs[0] !== input) return null;
  let listbox = ownerDoc.getElementById(listboxId),
    sameIdElements = elementsWithId.filter(element => element.id === listboxId);
  if (!listbox
    || !sameIdElements.length
    || !sameIdElements.includes(listbox)
    || sameIdElements.some(element => true !== element.isConnected
      || element.ownerDocument !== ownerDoc
      || "UL" !== element.tagName
      || "listbox" !== element.getAttribute("role")))
    return null;
  let listSelectContainer = listbox.closest(".sf-combo-listselect");
  return listSelectContainer && (true !== listSelectContainer.isConnected || listSelectContainer.ownerDocument !== ownerDoc)
    || sameIdElements.length > 1
      && (!listSelectContainer
        || sameIdElements.some(element => element.closest(".sf-combo-listselect") !== listSelectContainer || !listSelectContainer.contains(element)))
    ? null
    : listbox
}
function getSuccessFactorsNativeOptionText(option) {
  return option.textContent?.trim() || option.value?.trim() || ""
}
function getSuccessFactorsNativeSelectOptions(select) {
  return Array.from(select.options)
    .filter(option => isSelectableOptionText(getSuccessFactorsNativeOptionText(option))
      && !option.disabled
      && !option.closest("optgroup[disabled]"))
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getSuccessFactorsComboboxOptionText",
    () => getSuccessFactorsComboboxOptionText
  ),
  parcelHelpers.export(
    exports,
    "getSuccessFactorsComboboxItems",
    () => getSuccessFactorsComboboxItems
  ),
  parcelHelpers.export(
    exports,
    "getSuccessFactorsOwnedComboboxList",
    () => getSuccessFactorsOwnedComboboxList
  ),
  parcelHelpers.export(
    exports,
    "getSuccessFactorsNativeOptionText",
    () => getSuccessFactorsNativeOptionText
  ),
  parcelHelpers.export(
    exports,
    "getSuccessFactorsNativeSelectOptions",
    () => getSuccessFactorsNativeSelectOptions
  )
