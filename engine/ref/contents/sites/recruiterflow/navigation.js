var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function getRecruiterflowSubmitButton(root = document) {
  return Array.from(root.querySelectorAll("button#submit-application-button, button.submit-application-button"))
      .find(button => button.isConnected
        && !button.matches(":disabled")
        && "true" !== button.getAttribute("aria-disabled")
        && !button.closest("#tailorit-helper-id")
        && button.checkVisibility())
    || null
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getRecruiterflowSubmitButton",
    () => getRecruiterflowSubmitButton
  )
