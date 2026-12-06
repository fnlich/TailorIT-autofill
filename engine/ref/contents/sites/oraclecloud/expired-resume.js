var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "resumeOracleExpiredApplication",
    () => resumeOracleExpiredApplication
  );
let resumedPaths = new Set;
function resumeOracleExpiredApplication() {
  let pathname = window.location.pathname;
  if (!/\/(?:job\/[^/]+|jobs\/preview\/[^/]+)\/(?:easy-apply|apply)(?:\/|$)/.test(pathname)
    || resumedPaths.has(pathname))
    return false;
  let isVisible = element => element.isConnected && element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }),
    expiredDialogs = Array.from(document.querySelectorAll(".quick-apply-flow-summary-token-expired, .apply-flow-summary-token-expired"))
      .filter(isVisible);
  if (1 !== expiredDialogs.length) return false;
  let expiredDialog = expiredDialogs[0],
    dialogHeader = expiredDialog.querySelector(expiredDialog.classList.contains("quick-apply-flow-summary-token-expired")
      ? "h1.quick-apply-flow-dialog__header"
      : "h1.apply-flow-dialog__header");
  if (!dialogHeader
    || !isVisible(dialogHeader)
    || !/^Your page has expired\.$/i.test(dialogHeader.textContent?.trim() || "")) return false;
  let resumeButtons = Array.from(expiredDialog.querySelectorAll("button.apply-flow-dialog__button--primary"))
    .filter(button => isVisible(button)
      && !button.disabled
      && "true" !== button.getAttribute("aria-disabled")
      && /^Resume Application$/i.test(button.textContent?.trim() || ""));
  return 1 === resumeButtons.length && (resumedPaths.add(pathname), resumeButtons[0].click(), true)
}
