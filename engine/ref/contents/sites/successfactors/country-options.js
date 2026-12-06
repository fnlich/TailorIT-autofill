var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "readSuccessFactorsCountryOptions",
    () => readSuccessFactorsCountryOptions
  );
var _countryLabels = require("./country-labels"),
  _cancellation = require("~contents/methods/cancellation"),
  _delay = require("~utils/delay"),
  _selectOptions = require("./select-options");
async function readSuccessFactorsCountryOptions(combobox, listbox, isStillCurrent) {
  let readOptionTexts = () => (0, _selectOptions.getSuccessFactorsComboboxItems)(listbox)
      .map(_selectOptions.getSuccessFactorsComboboxOptionText),
    ariaLabel = combobox.getAttribute("aria-label")?.replace(/[*:]/g, "").trim(),
    listId = combobox.getAttribute("aria-owns") || combobox.getAttribute("aria-controls");
  if (!(0, _countryLabels.isSuccessFactorsCountryCatalogLabel)(ariaLabel || "") || listId !== listbox.id) return isStillCurrent ? [] : readOptionTexts();
  let scrollContainer = listbox.closest?.(".sf-combo-listselect");
  if (!scrollContainer) return isStillCurrent ? [] : readOptionTexts();
  let originalScrollTop = scrollContainer.scrollTop,
    previousSnapshot = "",
    stableCount = 0,
    previousItems = [],
    scrolledSnapshot = "";
  try {
    for (let attempt = 0; attempt < 20; attempt++) {
      if ((0, _cancellation.checkpoint)(),
        !combobox.isConnected
          || !scrollContainer.isConnected
          || !scrollContainer.contains(listbox)
          || isStillCurrent?.() === false
          || ((!isStillCurrent
              || previousSnapshot !== scrolledSnapshot
              || 0 === attempt
              || scrollContainer.scrollTop + scrollContainer.clientHeight < scrollContainer.scrollHeight - 2)
            && (scrollContainer.scrollTop = scrollContainer.scrollHeight,
              scrollContainer.dispatchEvent(new Event("scroll")),
              scrolledSnapshot = previousSnapshot),
            await (0, _delay.delay)(150),
            isStillCurrent?.() === false))
        return [];
      let optionTexts = readOptionTexts(),
        snapshot = JSON.stringify(optionTexts);
      stableCount = snapshot === previousSnapshot ? stableCount + 1 : 0,
        previousSnapshot = snapshot;
      let listboxes = Array.from(scrollContainer.querySelectorAll('ul[role="listbox"]'))
          .filter(list => list.id === listbox.id),
        firstPageSize = listboxes[0]?.querySelectorAll("li").length || 0,
        lastPageSize = listboxes.at(-1)?.querySelectorAll("li").length || 0,
        hasPartialLastPage = listboxes.length > 1 && lastPageSize > 0 && lastPageSize < firstPageSize,
        isAtBottom = scrollContainer.scrollTop + scrollContainer.clientHeight >= scrollContainer.scrollHeight - 2;
      if (isStillCurrent) {
        let items = listboxes.flatMap(page => Array.from(page.querySelectorAll("li")));
        if (previousItems.some((item, index) => items[index] !== item)) return [];
        previousItems = items;
        let hasPositionAttributes = items.some(item => null !== item.getAttribute("aria-setsize") || null !== item.getAttribute("aria-posinset")),
          hasSinglePagePositions = lastPageSize > 0
            && lastPageSize < 100
            && items.every((item, index) => Number(item.getAttribute("aria-posinset")) === index + 1 && Number(item.getAttribute("aria-setsize")) === items.length),
          hasPagedPositions = listboxes.length > 1
            && lastPageSize > 0
            && lastPageSize < 100
            && listboxes.slice(0, -1).every(page => 100 === page.querySelectorAll("li").length)
            && (!hasPositionAttributes
              || items.every((item, index) => {
                let setSize = Number(item.getAttribute("aria-setsize")),
                  expectedSetSize = Math.min(items.length, (Math.floor(index / 100) + 1) * 100);
                return Number(item.getAttribute("aria-posinset")) === index + 1 && (setSize === expectedSetSize || setSize === items.length)
              }));
        if (stableCount >= 2
          && isAtBottom
          && (hasSinglePagePositions || hasPagedPositions)
          && ![combobox, scrollContainer, ...listboxes].some(node => "true" === node.getAttribute("aria-busy"))) return optionTexts;
        continue
      }
      if (stableCount >= 2 && isAtBottom && (hasPartialLastPage || attempt >= 9)) return optionTexts
    }
    return isStillCurrent ? [] : readOptionTexts()
  } finally {
    scrollContainer.isConnected && (scrollContainer.scrollTop = originalScrollTop)
  }
}
