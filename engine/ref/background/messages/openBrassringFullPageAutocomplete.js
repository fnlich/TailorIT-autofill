var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function openBrassringFullPageAutocompleteInMainWorld(inputId) {
  let input = document.getElementById(inputId);
  if (!input) return { opened: false };
  let fieldContainer = input.closest(".fieldcontain"),
    dropdownTrigger = fieldContainer?.querySelector(".ui-icon-triangle-1-s, [ng-click*='blanketSearch']");
  if (!dropdownTrigger) return { opened: false };
  let mainWindow = window,
    originalPageSize = mainWindow.pageSize,
    restorePageSize = () => {
      undefined === originalPageSize ? delete mainWindow.pageSize : mainWindow.pageSize = originalPageSize
    },
    expandPageSize = () => {
      mainWindow.pageSize = 1e3;
      let jquery = mainWindow.jQuery || mainWindow.$,
        autocompleteWidget = jquery?.(input).data?.("uiAutocomplete");
      autocompleteWidget ? autocompleteWidget.pageIndex = 0 : input.pageIndex = 0
    },
    hasOpened = false;
  try {
    return input.focus(),
      dropdownTrigger.addEventListener("click", expandPageSize, { capture: true, once: true }),
      expandPageSize(),
      dropdownTrigger.click(),
      hasOpened = true,
      { opened: true }
  } catch {
    return { opened: false }
  } finally {
    hasOpened ? mainWindow.setTimeout(restorePageSize, 3e3) : restorePageSize()
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "openBrassringFullPageAutocompleteInMainWorld",
    () => openBrassringFullPageAutocompleteInMainWorld
  );
let _default = async(req, res) => {
  let tabId = req.sender.tab?.id,
    frameId = req.sender.frameId ?? 0,
    inputId = req.body?.inputId;
  if ("number" != typeof tabId
    || !("string" == typeof inputId && inputId.length > 0 && inputId.length <= 200 && /^[A-Za-z0-9_-]+$/.test(inputId))) {
    res.send({ opened: false });
    return
  }
  try {
    let injectionResults = await chrome.scripting.executeScript({
      target: { tabId: tabId, frameIds: [frameId] },
      func: openBrassringFullPageAutocompleteInMainWorld,
      args: [inputId],
      world: "MAIN"
    });
    res.send({
      opened: injectionResults.some(injectionResult => injectionResult.result?.opened)
    })
  } catch (error) {
    console.warn("[BrassRingAutofill] main-world-state-open-failed", error),
      res.send({ opened: false })
  }
};
exports.default = _default
