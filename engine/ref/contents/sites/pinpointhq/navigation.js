var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "PINPOINT_SUBMIT_BUTTON_XPATH",
    () => PINPOINT_SUBMIT_BUTTON_XPATH
  ),
  parcelHelpers.export(exports, "getPinpointSubmitButton", () => getPinpointSubmitButton);
let PINPOINT_SUBMIT_BUTTON_XPATH = '//form[@id="application-form"]//button[@type="submit"] | //form[@id="application-form"]//input[@type="submit"]';
function getPinpointSubmitButton(root = document) {
  return Array.from(root.querySelectorAll('form#application-form button[type="submit"], form#application-form input[type="submit"]'))
      .find(button => button.isConnected
        && !button.matches(":disabled")
        && "true" !== button.getAttribute("aria-disabled")
        && !button.closest("#tailorit-helper-id")
        && button.checkVisibility())
    || null
}
