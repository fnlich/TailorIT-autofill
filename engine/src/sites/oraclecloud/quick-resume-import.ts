import { waitForCondition } from "../../fill/methods/observer";
import { normalizeOracleApplyTokenUrl } from "./url";
function isElementVisible(element) {
  if (!element?.isConnected) return false;
  const rect = element.getBoundingClientRect();
  const style = window.getComputedStyle(element);
  return rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0";
}
function normalizeEasyApplyUrl(url) {
  return normalizeOracleApplyTokenUrl(url).replace(/\/jobs\/preview\/([^/]+)\/easy-apply\/?$/, "/job/$1/easy-apply");
}
function getQuickResumeImportInput() {
  const pathname = new URL(window.location.href).pathname;
  if (!/(?:^|\/)(?:job\/[^/]+|jobs\/preview\/[^/]+)\/easy-apply\/?$/.test(pathname)) return null;
  const fileInput = document.querySelector("input#quickProfileImport[type='file']");
  return fileInput?.isConnected && isElementVisible(fileInput.closest("quick-profile-import")) ? fileInput : null;
}
export function hasOracleQuickResumeImportSlot() {
  return !!getQuickResumeImportInput();
}
export async function uploadOracleQuickResumeImport(resumeDataTransfer, updateFieldRequiredStatus, updateFilledProgress) {
  const importInput = getQuickResumeImportInput() as HTMLInputElement;
  if (!importInput || importInput.disabled || !resumeDataTransfer?.files?.length) return false;
  const importContainer = importInput.closest("quick-profile-import");
  const initialApplyUrl = normalizeEasyApplyUrl(window.location.href);
  updateFieldRequiredStatus({
    label: "Resume/CV",
    required: importInput.required
  });
  importInput.files = resumeDataTransfer.files;
  importInput.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  const isImportSettled = await waitForCondition(() => normalizeEasyApplyUrl(window.location.href) === initialApplyUrl && (!!isElementVisible(importContainer?.querySelector(".apply-flow-profile-import--success")) || !isElementVisible(importContainer) && Array.from(document.querySelectorAll("apply-flow-block input:not([type='file']):not([type='hidden']), .quick-apply-flow__content input:not([type='file']):not([type='hidden'])")).some(input => !input.closest(".input-row--invisible") && isElementVisible(input))), {
    timeout: 45000,
    interval: 200,
    observeTarget: document.body
  });
  return !!isImportSettled && (updateFilledProgress("Resume/CV"), true);
}
