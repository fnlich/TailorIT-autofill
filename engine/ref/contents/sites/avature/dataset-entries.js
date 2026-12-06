var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getAvatureDatasetEntries", () => getAvatureDatasetEntries),
  parcelHelpers.export(exports, "getAvatureDatasetAddScope", () => getAvatureDatasetAddScope),
  parcelHelpers.export(exports, "trimAvatureDatasetEntries", () => trimAvatureDatasetEntries);
var _observer = require("~contents/methods/observer");
let DATASET_ENTRY_SELECTOR = 'div[id*="multipleDatasetEntry_"], fieldset.datasetField__row',
  DATASET_CONTAINER_SELECTOR = ".multipleDatasetWrapper, .multipleDataset, .MultipleDatasetEntryFormField, .datasetcontent, .datasetField";
function getAvatureDatasetEntries(container) {
  return Array.from(container.querySelectorAll(DATASET_ENTRY_SELECTOR))
    .filter(entry => {
      if (/(?:_|-)sample(?:$|[_-])/i.test(entry.id) || entry.closest(".TableSampleRow, .datasetField__row--sample"))
        return false;
      let parentEntry = entry.parentElement?.closest(DATASET_ENTRY_SELECTOR);
      if (parentEntry && container.contains(parentEntry)) return false;
      let parentContainer = entry.parentElement?.closest(DATASET_CONTAINER_SELECTOR);
      return !parentContainer || parentContainer === container || !container.contains(parentContainer)
    })
}
function getAvatureDatasetAddScope(container) {
  let addRowSelector = 'a[id*="addRowFor"]',
    addLinks = Array.from(container.querySelectorAll(addRowSelector))
      .filter(link => !link.closest(DATASET_ENTRY_SELECTOR) && link.closest(DATASET_CONTAINER_SELECTOR) === container);
  if (0 === addLinks.length) {
    let wrapper = container.closest(".multipleDatasetWrapper");
    if (!wrapper || wrapper === container) return null;
    let containersWithEntries = Array.from(wrapper.querySelectorAll(DATASET_CONTAINER_SELECTOR))
      .filter(datasetContainer => getAvatureDatasetEntries(datasetContainer).length > 0);
    if (1 !== containersWithEntries.length || containersWithEntries[0] !== container) return null;
    addLinks = Array.from(wrapper.querySelectorAll(addRowSelector))
      .filter(wrapperLink => !wrapperLink.closest(DATASET_ENTRY_SELECTOR) && wrapperLink.closest(DATASET_CONTAINER_SELECTOR) === wrapper)
  }
  if (1 !== addLinks.length) return null;
  let addScope = addLinks[0].parentElement;
  return addScope?.querySelectorAll(addRowSelector).length === 1 ? addScope : null
}
function getDatasetEntryRemoveButton(entry) {
  let removeButtons = Array.from(entry.querySelectorAll("a, button"))
    .filter(button => {
      if (button.closest(DATASET_ENTRY_SELECTOR) !== entry) return false;
      let buttonText = (button.textContent || "").replace(/\s+/g, " ").trim().toLowerCase(),
        isRemoveControl = button.matches(".action--remove, [name^='removeRowFor_']") || "remove" === buttonText;
      if (!isRemoveControl
        || !button.isConnected
        || button.matches(":disabled")
        || button instanceof HTMLButtonElement && "button" !== button.type
        || "true" === button.getAttribute("aria-disabled")
        || button.closest("[hidden], [inert]")
        || 0 === button.getClientRects().length)
        return false;
      let computedStyle = getComputedStyle(button);
      return "none" !== computedStyle.display && "hidden" !== computedStyle.visibility && "collapse" !== computedStyle.visibility
    });
  return 1 === removeButtons.length ? removeButtons[0] : null
}
async function trimAvatureDatasetEntries(container, targetCount) {
  if (!Number.isInteger(targetCount) || targetCount < 1 || !container.isConnected) return false;
  let entries = getAvatureDatasetEntries(container);
  for (; entries.length > targetCount;) {
    let previousEntries = entries,
      lastEntry = previousEntries[previousEntries.length - 1],
      removeButton = getDatasetEntryRemoveButton(lastEntry);
    if (!removeButton) return false;
    removeButton.click();
    let isRemoved = await (0, _observer.waitForCondition)(
      () => {
        if (!container.isConnected || lastEntry.isConnected) return false;
        let currentEntries = getAvatureDatasetEntries(container);
        return currentEntries.length === previousEntries.length - 1
          && currentEntries.every((entry, index) => entry === previousEntries[index])
      },
      { timeout: 1500, observeTarget: container }
    );
    if (!isRemoved) return false;
    entries = getAvatureDatasetEntries(container)
  }
  return true
}
