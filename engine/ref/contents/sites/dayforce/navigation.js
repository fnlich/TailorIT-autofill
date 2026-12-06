var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getDayforceRegistrationNextTarget",
    () => getDayforceRegistrationNextTarget
  );
var _auth = require("./auth");
function getDayforceRegistrationNextTarget({
  root: root = document,
  url: url,
  isVisible: isVisible = element => !element.closest('[hidden], [aria-hidden="true"]')
    && element.getClientRects().length > 0
    && "hidden" !== window.getComputedStyle(element).visibility
} = {}) {
  if ("register" !== (0, _auth.getDayforceAuthPageMode)(url)) return null;
  let mainElements = Array.from(root.querySelectorAll("main"));
  if (1 !== mainElements.length || !isVisible(mainElements[0])) return null;
  let nextButtonHosts = Array.from(mainElements[0].querySelectorAll('evr-button[label="Next"][type="submit"]'));
  if (1 !== nextButtonHosts.length || !isVisible(nextButtonHosts[0])) return null;
  let submitButtons = Array.from(nextButtonHosts[0].shadowRoot?.querySelectorAll('button[type="submit"][aria-label="Next"]') ?? []);
  if (1 !== submitButtons.length) return null;
  let nextButton = submitButtons[0];
  return !isVisible(nextButton) || nextButton.disabled || "true" === nextButton.getAttribute("aria-disabled")
    ? null
    : { element: nextButton, type: "continue", suppressClickTracking: true }
}
