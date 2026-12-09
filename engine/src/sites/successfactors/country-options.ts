import { isSuccessFactorsCountryCatalogLabel } from "./country-labels";
import { checkpoint } from "../../fill/methods/cancellation";
import { delay } from "../../utils/delay";
import { getSuccessFactorsComboboxItems, getSuccessFactorsComboboxOptionText } from "./select-options";
export async function readSuccessFactorsCountryOptions(combobox, listbox, isStillCurrent) {
  const readOptionTexts = () => getSuccessFactorsComboboxItems(listbox).map(getSuccessFactorsComboboxOptionText);
  const ariaLabel = combobox.getAttribute("aria-label")?.replace(/[*:]/g, "").trim();
  const listId = combobox.getAttribute("aria-owns") || combobox.getAttribute("aria-controls");
  if (!isSuccessFactorsCountryCatalogLabel(ariaLabel || "") || listId !== listbox.id) return isStillCurrent ? [] : readOptionTexts();
  const scrollContainer = listbox.closest?.(".sf-combo-listselect");
  if (!scrollContainer) return isStillCurrent ? [] : readOptionTexts();
  const originalScrollTop = scrollContainer.scrollTop;
  let previousSnapshot = "";
  let stableCount = 0;
  let previousItems = [];
  let scrolledSnapshot = "";
  try {
    for (let attempt = 0; attempt < 20; attempt++) {
      checkpoint();
      if (!combobox.isConnected || !scrollContainer.isConnected || !scrollContainer.contains(listbox) || isStillCurrent?.() === false || ((!isStillCurrent || previousSnapshot !== scrolledSnapshot || attempt === 0 || scrollContainer.scrollTop + scrollContainer.clientHeight < scrollContainer.scrollHeight - 2) && (scrollContainer.scrollTop = scrollContainer.scrollHeight, scrollContainer.dispatchEvent(new Event("scroll")), scrolledSnapshot = previousSnapshot), await delay(150), isStillCurrent?.() === false)) return [];
      const optionTexts = readOptionTexts();
      const snapshot = JSON.stringify(optionTexts);
      stableCount = snapshot === previousSnapshot ? stableCount + 1 : 0;
      previousSnapshot = snapshot;
      const listboxes = Array.from(scrollContainer.querySelectorAll('ul[role="listbox"]')).filter(list => list.id === listbox.id);
      const firstPageSize = listboxes[0]?.querySelectorAll("li").length || 0;
      const lastPageSize = listboxes.at(-1)?.querySelectorAll("li").length || 0;
      const hasPartialLastPage = listboxes.length > 1 && lastPageSize > 0 && lastPageSize < firstPageSize;
      const isAtBottom = scrollContainer.scrollTop + scrollContainer.clientHeight >= scrollContainer.scrollHeight - 2;
      if (isStillCurrent) {
        const items = listboxes.flatMap(page => Array.from(page.querySelectorAll("li")));
        if (previousItems.some((item, index) => items[index] !== item)) return [];
        previousItems = items;
        const hasPositionAttributes = items.some(item => item.getAttribute("aria-setsize") !== null || item.getAttribute("aria-posinset") !== null);
        const hasSinglePagePositions = lastPageSize > 0 && lastPageSize < 100 && items.every((item, index) => Number(item.getAttribute("aria-posinset")) === index + 1 && Number(item.getAttribute("aria-setsize")) === items.length);
        const hasPagedPositions = listboxes.length > 1 && lastPageSize > 0 && lastPageSize < 100 && listboxes.slice(0, -1).every(page => page.querySelectorAll("li").length === 100) && (!hasPositionAttributes || items.every((item, index) => {
          const setSize = Number(item.getAttribute("aria-setsize"));
          const expectedSetSize = Math.min(items.length, (Math.floor(index / 100) + 1) * 100);
          return Number(item.getAttribute("aria-posinset")) === index + 1 && (setSize === expectedSetSize || setSize === items.length);
        }));
        if (stableCount >= 2 && isAtBottom && (hasSinglePagePositions || hasPagedPositions) && ![combobox, scrollContainer, ...listboxes].some(node => node.getAttribute("aria-busy") === "true")) return optionTexts;
        continue;
      }
      if (stableCount >= 2 && isAtBottom && (hasPartialLastPage || attempt >= 9)) return optionTexts;
    }
    return isStillCurrent ? [] : readOptionTexts();
  } finally {
    if (scrollContainer.isConnected) scrollContainer.scrollTop = originalScrollTop;
  }
}
