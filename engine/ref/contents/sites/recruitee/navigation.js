var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function getRecruiteeSubmitButton(root = document) {
  let submitButtons = Array.from(root.querySelectorAll('form button[type="submit"]'))
      .filter(button => !button.closest("#tailorit-helper-id")
        && !button.disabled
        && !button.matches?.(":disabled")
        && !button.closest?.("[inert]")
        && "true" !== button.getAttribute("aria-disabled")
        && button.checkVisibility()),
    firstButton = submitButtons[0];
  return firstButton
    && submitButtons.every(button => button.form === firstButton.form
      && button.formAction === firstButton.formAction
      && button.formMethod === firstButton.formMethod
      && button.name === firstButton.name
      && button.value === firstButton.value)
    ? firstButton
    : null
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getRecruiteeSubmitButton", () => getRecruiteeSubmitButton)
