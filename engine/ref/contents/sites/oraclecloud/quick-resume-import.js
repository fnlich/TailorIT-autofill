var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "hasOracleQuickResumeImportSlot",
    () => hasOracleQuickResumeImportSlot
  ),
  parcelHelpers.export(
    exports,
    "uploadOracleQuickResumeImport",
    () => uploadOracleQuickResumeImport
  );
var _observer = require("~contents/methods/observer"),
  _url = require("~contents/sites/oraclecloud/url");
function isElementVisible(element) {
  if (!element?.isConnected) return false;
  let rect = element.getBoundingClientRect(),
    style = window.getComputedStyle(element);
  return rect.width > 0 && rect.height > 0 && "none" !== style.display && "hidden" !== style.visibility && "0" !== style.opacity
}
function normalizeEasyApplyUrl(url) {
  return (0, _url.normalizeOracleApplyTokenUrl)(url)
    .replace(
      /\/jobs\/preview\/([^/]+)\/easy-apply\/?$/,
      "/job/$1/easy-apply"
    )
}
function getQuickResumeImportInput() {
  let pathname = new URL(window.location.href).pathname;
  if (!/(?:^|\/)(?:job\/[^/]+|jobs\/preview\/[^/]+)\/easy-apply\/?$/.test(pathname)) return null;
  let fileInput = document.querySelector("input#quickProfileImport[type='file']");
  return fileInput?.isConnected && isElementVisible(fileInput.closest("quick-profile-import")) ? fileInput : null
}
function hasOracleQuickResumeImportSlot() {
  return !!getQuickResumeImportInput()
}
async function uploadOracleQuickResumeImport(resumeDataTransfer, updateFieldRequiredStatus, updateFilledProgress) {
  let importInput = getQuickResumeImportInput();
  if (!importInput || importInput.disabled || !resumeDataTransfer?.files?.length) return false;
  let importContainer = importInput.closest("quick-profile-import"),
    initialApplyUrl = normalizeEasyApplyUrl(window.location.href);
  updateFieldRequiredStatus({ label: "Resume/CV", required: importInput.required }),
    importInput.files = resumeDataTransfer.files,
    importInput.dispatchEvent(new Event("change", { bubbles: true }));
  let isImportSettled = await (0, _observer.waitForCondition)(
    () => normalizeEasyApplyUrl(window.location.href) === initialApplyUrl
      && (!!isElementVisible(importContainer?.querySelector(".apply-flow-profile-import--success"))
        || !isElementVisible(importContainer)
          && Array.from(document.querySelectorAll("apply-flow-block input:not([type='file']):not([type='hidden']), .quick-apply-flow__content input:not([type='file']):not([type='hidden'])"))
            .some(input => !input.closest(".input-row--invisible") && isElementVisible(input))),
    { timeout: 45e3, interval: 200, observeTarget: document.body }
  );
  return !!isImportSettled && (updateFilledProgress("Resume/CV"), true)
}
