var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isOracleQuickApplyPassivePage",
    () => isOracleQuickApplyPassivePage
  ),
  parcelHelpers.export(
    exports,
    "isOracleQuickApplyStartPath",
    () => isOracleQuickApplyStartPath
  ),
  parcelHelpers.export(exports, "getOracleQuickManualEntry", () => getOracleQuickManualEntry),
  parcelHelpers.export(
    exports,
    "waitForOracleQuickApplyReady",
    () => waitForOracleQuickApplyReady
  );
var _observer = require("~contents/methods/observer"),
  _quickResumeImport = require("~contents/sites/oraclecloud/quick-resume-import");
let QUICK_APPLY_BLOCK_SELECTOR = "quick-apply-flow-block > .apply-flow-block",
  BLOCK_TITLE_SELECTOR = "quick-apply-flow-block-title h2, quick-apply-flow-block-title h3, h2.apply-flow-block__title, h3.apply-flow-block__title",
  INTERACTIVE_CONTROL_SELECTOR = "input:not([type='hidden']):not([type='submit']), textarea, select, [role='listbox'], button.apply-flow-profile-item-tile__new-tile, ul.cx-select-pills-container button[role='radio'], ul.cx-select-pills-container button[role='checkbox']";
function isVisible(element) {
  return element.isConnected && element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
}
function getVisibleQuickApplyBlocks() {
  return Array.from(document.querySelectorAll(QUICK_APPLY_BLOCK_SELECTOR)).filter(isVisible)
}
function getBlockTitle(block) {
  return block.querySelector(BLOCK_TITLE_SELECTOR)?.textContent?.replace(/\s+/g, " ").trim() || ""
}
function isOracleQuickApplyPassivePage() {
  let blocks = getVisibleQuickApplyBlocks();
  return blocks.length > 0 && blocks.every(block => /^(summary|tax credits)$/i.test(getBlockTitle(block)))
}
function isOracleQuickApplyStartPath(pathname) {
  return /(?:^|\/)(?:job\/[^/]+|jobs\/preview\/[^/]+)\/easy-apply\/?$/.test(pathname)
}
function getOracleQuickManualEntry() {
  if (!isOracleQuickApplyStartPath(new URL(window.location.href).pathname)
    || (0, _quickResumeImport.hasOracleQuickResumeImportSlot)())
    return null;
  let manualLinks = Array.from(document.querySelectorAll("a.quick-apply-flow__manually--link"))
    .filter(link => isVisible(link)
      && "#" === link.getAttribute("href")
      && "true" !== link.getAttribute("aria-disabled")
      && /^manually$/i.test(link.textContent?.trim() || ""));
  return 1 === manualLinks.length ? manualLinks[0] : null
}
async function waitForOracleQuickApplyReady() {
  let initialUrl = window.location.href,
    urlChanged = false,
    previousElements = [],
    previousSignature = "",
    stableSince = 0,
    hasSnapshot = false,
    isReady = await (0, _observer.waitForCondition)(
      () => {
        if (window.location.href !== initialUrl) return urlChanged = true, true;
        let blocks = getVisibleQuickApplyBlocks(),
          isBusy = blocks.some(block => "true" === block.getAttribute("aria-busy")
            || Array.from(block.querySelectorAll('[aria-busy="true"]')).some(isVisible)),
          controls = blocks.flatMap(block => Array.from(block.querySelectorAll(INTERACTIVE_CONTROL_SELECTOR)))
            .filter(control => {
              if (control.closest(".input-row--invisible") || control.disabled || "true" === control.getAttribute("aria-disabled"))
                return false;
              let role = control.getAttribute("role");
              if (("radio" === role || "checkbox" === role) && !control.textContent?.trim()) return false;
              if (isVisible(control)) return true;
              if (!/^(checkbox|radio|file)$/.test(control.getAttribute("type") || "")) return false;
              let inputRow = control.closest(".input-row");
              return control.isConnected && !!inputRow && isVisible(inputRow)
            }),
          hasResumeImportSlot = (0, _quickResumeImport.hasOracleQuickResumeImportSlot)(),
          manualEntryLink = getOracleQuickManualEntry(),
          isPassivePage = blocks.length > 0 && blocks.every(block => /^(summary|tax credits)$/i.test(getBlockTitle(block)));
        if (isBusy || !hasResumeImportSlot && !manualEntryLink && !isPassivePage && 0 === controls.length) return hasSnapshot = false, false;
        let currentElements = [...blocks, ...controls, ...manualEntryLink ? [manualEntryLink] : []],
          signature = `${hasResumeImportSlot}|${blocks.map(getBlockTitle).join("|")}|${controls.map(control => control.closest(".input-row")?.textContent || "").join("|")}`;
        return !hasSnapshot
          || signature !== previousSignature
          || currentElements.length !== previousElements.length
          || currentElements.some((element, index) => element !== previousElements[index])
          ? (hasSnapshot = true,
            previousElements = currentElements,
            previousSignature = signature,
            stableSince = Date.now(),
            false)
          : Date.now() - stableSince >= 300
      },
      { timeout: 8e3, interval: 100, observeTarget: document.body }
    );
  return urlChanged ? "changed" : isReady ? "ready" : "timeout"
}
