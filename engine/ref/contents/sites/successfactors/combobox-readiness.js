var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "readSuccessFactorsComboboxOptions",
    () => readSuccessFactorsComboboxOptions
  );
var _delay = require("~utils/delay"),
  _cancellation = require("~contents/methods/cancellation"),
  _countryLabels = require("./country-labels"),
  _countryOptions = require("./country-options"),
  _selectOptions = require("./select-options");
let MAX_WAIT_MS = 3e3, MIN_OPEN_MS = 500, STABLE_MS = 100;
async function readSuccessFactorsComboboxOptions(combobox, readOptions) {
  (0, _cancellation.checkpoint)(),
    readOptions ||= (0, _countryLabels.isSuccessFactorsCountryCatalogLabel)(combobox.getAttribute("aria-label")?.replace(/[*:]/g, "").trim() || "")
      ? _countryOptions.readSuccessFactorsCountryOptions
      : undefined;
  let ownerDoc = combobox.ownerDocument || document,
    listId = combobox.getAttribute("aria-owns") || combobox.getAttribute("aria-controls") || "";
  if (!listId || false === combobox.isConnected) return [];
  let fieldContainer = combobox.closest?.(".sfCascadingPicklist, .RCMFormField") || combobox.parentElement,
    form = combobox.closest?.("form"),
    isSameCombobox = () => false !== combobox.isConnected
      && "INPUT" === combobox.tagName
      && "text" === (combobox.getAttribute("type") || "text").toLowerCase()
      && "combobox" === combobox.getAttribute("role")
      && (combobox.ownerDocument || document) === ownerDoc
      && (combobox.getAttribute("aria-owns") || combobox.getAttribute("aria-controls")) === listId
      && (combobox.closest?.(".sfCascadingPicklist, .RCMFormField") || combobox.parentElement) === fieldContainer
      && combobox.closest?.("form") === form
      && (!combobox.id || ownerDoc.getElementById(combobox.id) === combobox),
    getOwnedList = () => (0, _selectOptions.getSuccessFactorsOwnedComboboxList)(combobox),
    getListItems = listElement => (0, _selectOptions.getSuccessFactorsComboboxItems)(listElement),
    initialList = getOwnedList(),
    initialItems = getListItems(initialList),
    initialTexts = initialItems.map(_selectOptions.getSuccessFactorsComboboxOptionText),
    isBusy = ownedList => [combobox, fieldContainer, ownedList].some(node => node?.getAttribute("aria-busy") === "true"),
    sawBusy = isBusy(initialList),
    isDisabled = combobox.disabled || combobox.matches?.(":disabled") || "true" === combobox.getAttribute("aria-disabled");
  if (isDisabled) return sawBusy || readOptions ? [] : initialTexts;
  let startTime = Date.now(),
    previousList = initialList,
    previousItems = initialItems,
    previousTexts = initialTexts,
    lastChangeTime = startTime;
  try {
    for (combobox.click(); isSameCombobox();) {
      (0, _cancellation.checkpoint)();
      let currentList = getOwnedList(),
        currentItems = getListItems(currentList),
        currentTexts = currentItems.map(_selectOptions.getSuccessFactorsComboboxOptionText),
        isCurrentlyBusy = isBusy(currentList),
        hasChanged = currentList !== previousList
          || currentItems.length !== previousItems.length
          || currentItems.some((item, index) => item !== previousItems[index] || currentTexts[index] !== previousTexts[index]);
      if (hasChanged && (lastChangeTime = Date.now()),
        previousList = currentList,
        previousItems = currentItems,
        previousTexts = currentTexts,
        !isCurrentlyBusy
          && currentItems.length > 0
          && (sawBusy || Date.now() - startTime >= MIN_OPEN_MS && Date.now() - lastChangeTime >= STABLE_MS)) {
        if (!readOptions || !currentList) return currentTexts;
        let customOptions = await readOptions(combobox, currentList);
        return isSameCombobox() ? customOptions : []
      }
      sawBusy ||= isCurrentlyBusy;
      let remainingMs = MAX_WAIT_MS - (Date.now() - startTime);
      if (remainingMs <= 0) break;
      await (0, _delay.delay)(Math.min(25, remainingMs))
    }
    return []
  } finally {
    isSameCombobox() && combobox.blur()
  }
}
