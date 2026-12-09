export function openBrassringFullPageAutocompleteInMainWorld(inputId) {
  const input = document.getElementById(inputId) as any;
  if (!input) return {
    opened: false
  };
  const fieldContainer = input.closest(".fieldcontain");
  const dropdownTrigger = fieldContainer?.querySelector(".ui-icon-triangle-1-s, [ng-click*='blanketSearch']");
  if (!dropdownTrigger) return {
    opened: false
  };
  const mainWindow = window;
  const originalPageSize = mainWindow.pageSize;
  const restorePageSize = () => {
    if (originalPageSize === undefined) delete mainWindow.pageSize;else mainWindow.pageSize = originalPageSize;
  };
  const expandPageSize = () => {
    mainWindow.pageSize = 1000;
    const jquery = mainWindow.jQuery || mainWindow.$;
    const autocompleteWidget = jquery?.(input).data?.("uiAutocomplete");
    if (autocompleteWidget) autocompleteWidget.pageIndex = 0;else input.pageIndex = 0;
  };
  let hasOpened = false;
  try {
    input.focus();
    dropdownTrigger.addEventListener("click", expandPageSize, {
      capture: true,
      once: true
    });
    expandPageSize();
    dropdownTrigger.click();
    hasOpened = true;
    return {
      opened: true
    };
  } catch {
    return {
      opened: false
    };
  } finally {
    if (hasOpened) mainWindow.setTimeout(restorePageSize, 3000);else restorePageSize();
  }
}
const _default = async (req, res) => {
  const tabId = req.sender.tab?.id;
  const frameId = req.sender.frameId ?? 0;
  const inputId = req.body?.inputId;
  if (typeof tabId !== "number" || !(typeof inputId === "string" && inputId.length > 0 && inputId.length <= 200 && /^[A-Za-z0-9_-]+$/.test(inputId))) {
    res.send({
      opened: false
    });
    return;
  }
  try {
    const injectionResults = await chrome.scripting.executeScript({
      target: {
        tabId,
        frameIds: [frameId]
      },
      func: openBrassringFullPageAutocompleteInMainWorld,
      args: [inputId],
      world: "MAIN"
    });
    res.send({
      opened: injectionResults.some(injectionResult => injectionResult.result?.opened)
    });
  } catch (error) {
    console.warn("[BrassRingAutofill] main-world-state-open-failed", error);
    res.send({
      opened: false
    });
  }
};
export default _default;
