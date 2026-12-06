var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function isRenderedPaycomElement(element) {
  let style = element.ownerDocument?.defaultView?.getComputedStyle(element);
  return !element.hidden && element.getClientRects().length > 0 && style?.display !== "none" && style?.visibility !== "hidden"
}
function getPaycomContactDialog(root = document) {
  let rootElement = root,
    dialogs = [
      ...rootElement.matches?.('[role="dialog"]') ? [rootElement] : [],
      ...Array.from(root.querySelectorAll('[role="dialog"]'))
    ].filter(isRenderedPaycomElement);
  if (1 !== dialogs.length) return null;
  let dialog = dialogs[0],
    phoneInputs = Array.from(dialog.querySelectorAll('input#candidate-primary-phone-field[data-testid$="internationalphonenumbers"]:not([disabled]):not([readonly])'))
      .filter(isRenderedPaycomElement),
    phoneCountryButtons = Array.from(dialog.querySelectorAll('button[data-testid="international-phone-button"]:not([disabled])'))
      .filter(isRenderedPaycomElement);
  if (1 !== phoneInputs.length || 1 !== phoneCountryButtons.length) return null;
  let isGettingStarted = Array.from(dialog.querySelectorAll("h1,h2,h3,h4,h5,h6"))
      .some(heading => isRenderedPaycomElement(heading) && heading.textContent?.trim() === "Getting You Started"),
    continueButtons = Array.from(dialog.querySelectorAll(isGettingStarted
        ? 'button[data-testid="createAccountNextButton-loadingbutton"]:not([disabled]), button[data-testid="submitApplication-loadingbutton"]:not([disabled])'
        : 'button[data-testid="submitApplication-loadingbutton"]:not([disabled])'))
      .filter(button => isRenderedPaycomElement(button)
        && "true" !== button.getAttribute("aria-disabled")
        && button.textContent?.trim() === "Continue To Application");
  return 1 === continueButtons.length ? dialog : null
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isRenderedPaycomElement", () => isRenderedPaycomElement),
  parcelHelpers.export(exports, "getPaycomContactDialog", () => getPaycomContactDialog)
