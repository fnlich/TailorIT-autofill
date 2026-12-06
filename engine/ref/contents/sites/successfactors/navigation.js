var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isSuccessFactorsControlVisible",
    () => isSuccessFactorsControlVisible
  ),
  parcelHelpers.export(
    exports,
    "getSuccessFactorsSignInButton",
    () => getSuccessFactorsSignInButton
  );
var _signinCredentials = require("./signin-credentials");
function isSuccessFactorsControlVisible(element) {
  return !element.closest('[hidden], [aria-hidden="true"], .displayNone')
    && element.getClientRects().length > 0
    && "hidden" !== window.getComputedStyle(element).visibility
}
function getSuccessFactorsSignInButton(root = document, isVisible = isSuccessFactorsControlVisible) {
  let signInFields = (0, _signinCredentials.findSuccessFactorsSignInFields)(root, isVisible),
    careerForm = signInFields?.email.closest("form#careerform");
  if (!careerForm) return null;
  let signInButtons = Array.from(careerForm.querySelectorAll('button[type="submit"], button:not([type]), input[type="submit"]'))
    .filter(button => {
      let buttonText = (button.textContent || button.getAttribute("value") || button.getAttribute("aria-label") || "").replace(
          /\s+/g,
          " "
        )
        .trim();
      return /^sign\s*in$/i.test(buttonText)
        && isVisible(button)
        && !button.disabled
        && "true" !== button.getAttribute("aria-disabled")
    });
  return 1 === signInButtons.length ? signInButtons[0] : null
}
