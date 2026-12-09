const resumedPaths = new Set();
export function resumeOracleExpiredApplication() {
  const pathname = window.location.pathname;
  if (!/\/(?:job\/[^/]+|jobs\/preview\/[^/]+)\/(?:easy-apply|apply)(?:\/|$)/.test(pathname) || resumedPaths.has(pathname)) return false;
  const isVisible = element => element.isConnected && element.checkVisibility({
    checkOpacity: true,
    checkVisibilityCSS: true
  });
  const expiredDialogs = Array.from(document.querySelectorAll(".quick-apply-flow-summary-token-expired, .apply-flow-summary-token-expired")).filter(isVisible);
  if (expiredDialogs.length !== 1) return false;
  const expiredDialog = expiredDialogs[0];
  const dialogHeader = expiredDialog.querySelector(expiredDialog.classList.contains("quick-apply-flow-summary-token-expired") ? "h1.quick-apply-flow-dialog__header" : "h1.apply-flow-dialog__header");
  if (!dialogHeader || !isVisible(dialogHeader) || !/^Your page has expired\.$/i.test(dialogHeader.textContent?.trim() || "")) return false;
  const resumeButtons = Array.from(expiredDialog.querySelectorAll<HTMLButtonElement>("button.apply-flow-dialog__button--primary")).filter(button => isVisible(button) && !button.disabled && button.getAttribute("aria-disabled") !== "true" && /^Resume Application$/i.test(button.textContent?.trim() || ""));
  return resumeButtons.length === 1 && (resumedPaths.add(pathname), resumeButtons[0].click(), true);
}
