var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function getIsolvedQuickApplyButtonText(button) {
  if ("apply" !== button.id && "apply_button" !== button.id) return;
  let buttonText = "INPUT" === button.tagName ? button.value : button.innerText || button.textContent;
  return buttonText?.replace(/\s+/g, " ").trim() || undefined
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getIsolvedQuickApplyButtonText",
    () => getIsolvedQuickApplyButtonText
  )
