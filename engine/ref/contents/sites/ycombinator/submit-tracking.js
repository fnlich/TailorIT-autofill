var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function resolveYCombinatorSubmitButton(target) {
  let closestFn = target?.closest;
  if ("function" != typeof closestFn) return null;
  let button = closestFn.call(target, "button");
  return !button
    || "button" !== button.tagName.toLowerCase()
    || "submit" !== (button.getAttribute("type") || "").toLowerCase()
    || button.disabled
    || button.hasAttribute("disabled")
    ? null
    : button
}
function getYCombinatorSubmitButton(root = document) {
  return Array.from(root.querySelectorAll('button[type="submit"]'))
      .find(button => resolveYCombinatorSubmitButton(button) === button)
    || null
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "resolveYCombinatorSubmitButton",
    () => resolveYCombinatorSubmitButton
  ),
  parcelHelpers.export(exports, "getYCombinatorSubmitButton", () => getYCombinatorSubmitButton)
