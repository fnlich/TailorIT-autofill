var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isSmartRecruitersTextCommitted",
    () => isSmartRecruitersTextCommitted
  );
let normalizePhoneDigits = value => value.replace(/[\s().-]/g, "").replace(/^\+/, "");
function isSmartRecruitersTextCommitted(input, expectedValue) {
  if ("tel" !== input.type) return input.value.trim() === expectedValue.trim();
  let expectedDigits = normalizePhoneDigits(expectedValue);
  if (!/^\d+$/.test(expectedDigits)
    || normalizePhoneDigits(input.value) !== expectedDigits
    || !input.isConnected
    || input.disabled
    || input.readOnly
    || input.matches(":disabled")
    || !input.checkValidity()
    || "true" === input.getAttribute("aria-invalid"))
    return false;
  let splInputHost = input.getRootNode().host;
  return splInputHost?.tagName.toLowerCase() !== "spl-input"
    || "true" !== splInputHost.getAttribute("aria-invalid")
      && ("string" != typeof splInputHost.value || normalizePhoneDigits(splInputHost.value) === expectedDigits)
}
