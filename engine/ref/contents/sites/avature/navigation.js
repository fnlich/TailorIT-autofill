var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function getAvatureContinueButton(root = document) {
  let continueButtons = Array.from(root.querySelectorAll('button.nextButton[name="next"]'))
    .filter(button => button.getClientRects().length > 0
      && "hidden" !== getComputedStyle(button).visibility
      && !button.disabled
      && !button.matches?.(":disabled")
      && !button.closest?.("[inert]")
      && "true" !== button.getAttribute("aria-disabled")
      && /^(next|continue)$/i.test((button.textContent || "").trim()));
  return 1 === continueButtons.length ? continueButtons[0] : null
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getAvatureContinueButton", () => getAvatureContinueButton)
