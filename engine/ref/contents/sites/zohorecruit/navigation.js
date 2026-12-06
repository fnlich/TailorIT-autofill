var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function getZohoNavigationButton(root = document) {
  let submitButtons = Array.from(root.querySelectorAll('#cw-submit-btn button[type="submit"]'))
    .filter(candidate => !candidate.disabled
      && "true" !== candidate.getAttribute("aria-disabled")
      && !candidate.classList.contains("lyteDisabled")
      && !candidate.closest('[hidden], [aria-hidden="true"], #tailorit-helper-id')
      && candidate.checkVisibility());
  if (1 !== submitButtons.length) return null;
  let button = submitButtons[0],
    buttonText = button.textContent?.replace(/\s+/g, " ").trim().toLowerCase();
  return "next" === buttonText || "continue" === buttonText
    ? { element: button, type: "continue" }
    : "submit" === buttonText || "submit application" === buttonText || "apply" === buttonText || "send" === buttonText
      ? { element: button, type: "submit" }
      : null
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getZohoNavigationButton", () => getZohoNavigationButton)
