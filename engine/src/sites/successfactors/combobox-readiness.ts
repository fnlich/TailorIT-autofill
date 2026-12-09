import { delay } from "../../utils/delay";
import { checkpoint } from "../../fill/methods/cancellation";
import { isSuccessFactorsCountryCatalogLabel } from "./country-labels";
import { readSuccessFactorsCountryOptions } from "./country-options";
import { getSuccessFactorsOwnedComboboxList, getSuccessFactorsComboboxItems, getSuccessFactorsComboboxOptionText } from "./select-options";
import { MAX_WAIT_MS, MIN_OPEN_MS, STABLE_MS } from "../../constants/sites/successfactors";
export async function readSuccessFactorsComboboxOptions(combobox, readOptions?) {
  checkpoint();
  readOptions ||= isSuccessFactorsCountryCatalogLabel(combobox.getAttribute("aria-label")?.replace(/[*:]/g, "").trim() || "") ? readSuccessFactorsCountryOptions : undefined;
  const ownerDoc = combobox.ownerDocument || document;
  const listId = combobox.getAttribute("aria-owns") || combobox.getAttribute("aria-controls") || "";
  if (!listId || combobox.isConnected === false) return [];
  const fieldContainer = combobox.closest?.(".sfCascadingPicklist, .RCMFormField") || combobox.parentElement;
  const form = combobox.closest?.("form");
  const isSameCombobox = () => combobox.isConnected !== false && combobox.tagName === "INPUT" && (combobox.getAttribute("type") || "text").toLowerCase() === "text" && combobox.getAttribute("role") === "combobox" && (combobox.ownerDocument || document) === ownerDoc && (combobox.getAttribute("aria-owns") || combobox.getAttribute("aria-controls")) === listId && (combobox.closest?.(".sfCascadingPicklist, .RCMFormField") || combobox.parentElement) === fieldContainer && combobox.closest?.("form") === form && (!combobox.id || ownerDoc.getElementById(combobox.id) === combobox);
  const getOwnedList = () => getSuccessFactorsOwnedComboboxList(combobox);
  const getListItems = listElement => getSuccessFactorsComboboxItems(listElement);
  const initialList = getOwnedList();
  const initialItems = getListItems(initialList);
  const initialTexts = initialItems.map(getSuccessFactorsComboboxOptionText);
  const isBusy = ownedList => [combobox, fieldContainer, ownedList].some(node => node?.getAttribute("aria-busy") === "true");
  let sawBusy = isBusy(initialList);
  const isDisabled = combobox.disabled || combobox.matches?.(":disabled") || combobox.getAttribute("aria-disabled") === "true";
  if (isDisabled) return sawBusy || readOptions ? [] : initialTexts;
  const startTime = Date.now();
  let previousList = initialList;
  let previousItems = initialItems;
  let previousTexts = initialTexts;
  let lastChangeTime = startTime;
  try {
    combobox.click();
    while (isSameCombobox()) {
      checkpoint();
      const currentList = getOwnedList();
      const currentItems = getListItems(currentList);
      const currentTexts = currentItems.map(getSuccessFactorsComboboxOptionText);
      const isCurrentlyBusy = isBusy(currentList);
      const hasChanged = currentList !== previousList || currentItems.length !== previousItems.length || currentItems.some((item, index) => item !== previousItems[index] || currentTexts[index] !== previousTexts[index]);
      if (hasChanged) lastChangeTime = Date.now();
      previousList = currentList;
      previousItems = currentItems;
      previousTexts = currentTexts;
      if (!isCurrentlyBusy && currentItems.length > 0 && (sawBusy || Date.now() - startTime >= MIN_OPEN_MS && Date.now() - lastChangeTime >= STABLE_MS)) {
        if (!readOptions || !currentList) return currentTexts;
        const customOptions = await readOptions(combobox, currentList);
        return isSameCombobox() ? customOptions : [];
      }
      sawBusy ||= isCurrentlyBusy;
      const remainingMs = MAX_WAIT_MS - (Date.now() - startTime);
      if (remainingMs <= 0) break;
      await delay(Math.min(25, remainingMs));
    }
    return [];
  } finally {
    if (isSameCombobox()) combobox.blur();
  }
}
