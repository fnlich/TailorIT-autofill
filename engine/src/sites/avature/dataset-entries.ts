import { waitForCondition } from "../../fill/methods/observer";
import { DATASET_ENTRY_SELECTOR, DATASET_CONTAINER_SELECTOR, ADD_ROW_SELECTOR } from "../../constants/sites/avature";
export function getAvatureDatasetEntries(container) {
  return Array.from(container.querySelectorAll(DATASET_ENTRY_SELECTOR)).filter(entry => {
    if (/(?:_|-)sample(?:$|[_-])/i.test(entry.id) || entry.closest(".TableSampleRow, .datasetField__row--sample")) return false;
    const parentEntry = entry.parentElement?.closest(DATASET_ENTRY_SELECTOR);
    if (parentEntry && container.contains(parentEntry)) return false;
    const parentContainer = entry.parentElement?.closest(DATASET_CONTAINER_SELECTOR);
    return !parentContainer || parentContainer === container || !container.contains(parentContainer);
  });
}
export function getAvatureDatasetAddScope(container) {
  let addLinks = Array.from(container.querySelectorAll(ADD_ROW_SELECTOR)).filter(link => !link.closest(DATASET_ENTRY_SELECTOR) && link.closest(DATASET_CONTAINER_SELECTOR) === container);
  if (addLinks.length === 0) {
    const wrapper = container.closest(".multipleDatasetWrapper");
    if (!wrapper || wrapper === container) return null;
    const containersWithEntries = Array.from(wrapper.querySelectorAll(DATASET_CONTAINER_SELECTOR)).filter(datasetContainer => getAvatureDatasetEntries(datasetContainer).length > 0);
    if (containersWithEntries.length !== 1 || containersWithEntries[0] !== container) return null;
    addLinks = Array.from(wrapper.querySelectorAll(ADD_ROW_SELECTOR)).filter(wrapperLink => !wrapperLink.closest(DATASET_ENTRY_SELECTOR) && wrapperLink.closest(DATASET_CONTAINER_SELECTOR) === wrapper);
  }
  if (addLinks.length !== 1) return null;
  const addScope = addLinks[0].parentElement;
  return addScope?.querySelectorAll(ADD_ROW_SELECTOR).length === 1 ? addScope : null;
}
function getDatasetEntryRemoveButton(entry) {
  const removeButtons = Array.from(entry.querySelectorAll("a, button")).filter(button => {
    if (button.closest(DATASET_ENTRY_SELECTOR) !== entry) return false;
    const buttonText = (button.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
    const isRemoveControl = button.matches(".action--remove, [name^='removeRowFor_']") || buttonText === "remove";
    if (!isRemoveControl || !button.isConnected || button.matches(":disabled") || button instanceof HTMLButtonElement && button.type !== "button" || button.getAttribute("aria-disabled") === "true" || button.closest("[hidden], [inert]") || button.getClientRects().length === 0) return false;
    const computedStyle = getComputedStyle(button);
    return computedStyle.display !== "none" && computedStyle.visibility !== "hidden" && computedStyle.visibility !== "collapse";
  });
  return removeButtons.length === 1 ? removeButtons[0] : null;
}
export async function trimAvatureDatasetEntries(container, targetCount) {
  if (!Number.isInteger(targetCount) || targetCount < 1 || !container.isConnected) return false;
  let entries = getAvatureDatasetEntries(container);
  while (entries.length > targetCount) {
    const previousEntries = entries;
    const lastEntry = previousEntries[previousEntries.length - 1];
    const removeButton = getDatasetEntryRemoveButton(lastEntry);
    if (!removeButton) return false;
    removeButton.click();
    const isRemoved = await waitForCondition(() => {
      if (!container.isConnected || lastEntry.isConnected) return false;
      const currentEntries = getAvatureDatasetEntries(container);
      return currentEntries.length === previousEntries.length - 1 && currentEntries.every((entry, index) => entry === previousEntries[index]);
    }, {
      timeout: 1500,
      observeTarget: container
    });
    if (!isRemoved) return false;
    entries = getAvatureDatasetEntries(container);
  }
  return true;
}
