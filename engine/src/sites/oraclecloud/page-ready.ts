import { waitForCondition } from "../../fill/methods/observer";
import { hasOracleQuickResumeImportSlot } from "./quick-resume-import";
import { QUICK_APPLY_BLOCK_SELECTOR, BLOCK_TITLE_SELECTOR, INTERACTIVE_CONTROL_SELECTOR } from "../../constants/sites/oraclecloud";
function isVisible(element) {
  return element.isConnected && element.checkVisibility({
    checkOpacity: true,
    checkVisibilityCSS: true
  });
}
function getVisibleQuickApplyBlocks() {
  return Array.from(document.querySelectorAll(QUICK_APPLY_BLOCK_SELECTOR)).filter(isVisible);
}
function getBlockTitle(block) {
  return block.querySelector(BLOCK_TITLE_SELECTOR)?.textContent?.replace(/\s+/g, " ").trim() || "";
}
export function isOracleQuickApplyPassivePage() {
  const blocks = getVisibleQuickApplyBlocks();
  return blocks.length > 0 && blocks.every(block => /^(summary|tax credits)$/i.test(getBlockTitle(block)));
}
export function isOracleQuickApplyStartPath(pathname) {
  return /(?:^|\/)(?:job\/[^/]+|jobs\/preview\/[^/]+)\/easy-apply\/?$/.test(pathname);
}
export function getOracleQuickManualEntry() {
  if (!isOracleQuickApplyStartPath(new URL(window.location.href).pathname) || hasOracleQuickResumeImportSlot()) return null;
  const manualLinks = Array.from(document.querySelectorAll("a.quick-apply-flow__manually--link")).filter(link => isVisible(link) && link.getAttribute("href") === "#" && link.getAttribute("aria-disabled") !== "true" && /^manually$/i.test(link.textContent?.trim() || ""));
  return manualLinks.length === 1 ? manualLinks[0] : null;
}
export async function waitForOracleQuickApplyReady() {
  const initialUrl = window.location.href;
  let urlChanged = false;
  let previousElements = [];
  let previousSignature = "";
  let stableSince = 0;
  let hasSnapshot = false;
  const isReady = await waitForCondition(() => {
    if (window.location.href !== initialUrl) {
      urlChanged = true;
      return true;
    }
    const blocks = getVisibleQuickApplyBlocks();
    const isBusy = blocks.some(block => block.getAttribute("aria-busy") === "true" || Array.from(block.querySelectorAll('[aria-busy="true"]')).some(isVisible));
    const controls = blocks.flatMap(block => Array.from(block.querySelectorAll(INTERACTIVE_CONTROL_SELECTOR))).filter((control: any) => {
      if (control.closest(".input-row--invisible") || control.disabled || control.getAttribute("aria-disabled") === "true") return false;
      const role = control.getAttribute("role");
      if ((role === "radio" || role === "checkbox") && !control.textContent?.trim()) return false;
      if (isVisible(control)) return true;
      if (!/^(checkbox|radio|file)$/.test(control.getAttribute("type") || "")) return false;
      const inputRow = control.closest(".input-row");
      return control.isConnected && !!inputRow && isVisible(inputRow);
    });
    const hasResumeImportSlot = hasOracleQuickResumeImportSlot();
    const manualEntryLink = getOracleQuickManualEntry();
    const isPassivePage = blocks.length > 0 && blocks.every(block => /^(summary|tax credits)$/i.test(getBlockTitle(block)));
    if (isBusy || !hasResumeImportSlot && !manualEntryLink && !isPassivePage && controls.length === 0) {
      hasSnapshot = false;
      return false;
    }
    const currentElements = [...blocks, ...controls, ...(manualEntryLink ? [manualEntryLink] : [])];
    const signature = `${hasResumeImportSlot}|${blocks.map(getBlockTitle).join("|")}|${controls.map(control => control.closest(".input-row")?.textContent || "").join("|")}`;
    return !hasSnapshot || signature !== previousSignature || currentElements.length !== previousElements.length || currentElements.some((element, index) => element !== previousElements[index]) ? (hasSnapshot = true, previousElements = currentElements, previousSignature = signature, stableSince = Date.now(), false) : Date.now() - stableSince >= 300;
  }, {
    timeout: 8000,
    interval: 100,
    observeTarget: document.body
  });
  return urlChanged ? "changed" : isReady ? "ready" : "timeout";
}
