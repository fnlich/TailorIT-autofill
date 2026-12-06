var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function isSmartRecruitersOptionAvailable(option) {
  return false !== option.isConnected
    && true !== option.disabled
    && option.getAttribute?.("disabled") == null
    && option.getAttribute?.("aria-disabled") !== "true"
    && !option.matches?.(":disabled")
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isSmartRecruitersOptionAvailable",
    () => isSmartRecruitersOptionAvailable
  )
