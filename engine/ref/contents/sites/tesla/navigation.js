var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function getTeslaNextTrackingButton(root = document) {
  let nextButtons = Array.from(root.querySelectorAll('button[name="next"]'))
    .filter(button => false !== button.isConnected
      && button.getClientRects().length > 0
      && "hidden" !== getComputedStyle(button).visibility
      && "none" !== getComputedStyle(button).display
      && !button.disabled
      && !button.matches?.(":disabled")
      && !button.closest?.("[inert]")
      && "true" !== button.getAttribute("aria-disabled")
      && !button.closest('[aria-hidden="true"], [hidden], [inert]'));
  return 1 === nextButtons.length ? nextButtons[0] : null
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getTeslaNextTrackingButton", () => getTeslaNextTrackingButton)
