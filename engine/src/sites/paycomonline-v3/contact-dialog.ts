export function isRenderedPaycomElement(element) {
  const style = element.ownerDocument?.defaultView?.getComputedStyle(element);
  return !element.hidden && element.getClientRects().length > 0 && style?.display !== "none" && style?.visibility !== "hidden";
}
export function getPaycomContactDialog(root = document) {
  const rootElement = root as any;
  const dialogs = [...(rootElement.matches?.('[role="dialog"]') ? [rootElement] : []), ...Array.from(root.querySelectorAll('[role="dialog"]'))].filter(isRenderedPaycomElement);
  if (dialogs.length !== 1) return null;
  const dialog = dialogs[0];
  const phoneInputs = Array.from(dialog.querySelectorAll('input#candidate-primary-phone-field[data-testid$="internationalphonenumbers"]:not([disabled]):not([readonly])')).filter(isRenderedPaycomElement);
  const phoneCountryButtons = Array.from(dialog.querySelectorAll('button[data-testid="international-phone-button"]:not([disabled])')).filter(isRenderedPaycomElement);
  if (phoneInputs.length !== 1 || phoneCountryButtons.length !== 1) return null;
  const isGettingStarted = Array.from(dialog.querySelectorAll("h1,h2,h3,h4,h5,h6")).some(heading => isRenderedPaycomElement(heading) && heading.textContent?.trim() === "Getting You Started");
  const continueButtons = Array.from(dialog.querySelectorAll(isGettingStarted ? 'button[data-testid="createAccountNextButton-loadingbutton"]:not([disabled]), button[data-testid="submitApplication-loadingbutton"]:not([disabled])' : 'button[data-testid="submitApplication-loadingbutton"]:not([disabled])')).filter(button => isRenderedPaycomElement(button) && button.getAttribute("aria-disabled") !== "true" && button.textContent?.trim() === "Continue To Application");
  return continueButtons.length === 1 ? dialog : null;
}
