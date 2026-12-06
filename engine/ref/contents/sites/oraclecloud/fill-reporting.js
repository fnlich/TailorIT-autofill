var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "reportOracleFillingProgress",
    () => reportOracleFillingProgress
  );
var _messaging = require("@plasmohq/messaging"),
  _track = require("~contents/methods/track");
async function reportOracleFillingProgress(fieldProgress, progressTracker, timing, stopReason = "completed") {
  let startUrl = window.location.href,
    verificationResult = fieldProgress ? await fieldProgress.flush() : { verificationStatus: "unconfirmed", pendingVerificationCount: 0 };
  if ("cancelled" === verificationResult.verificationStatus
    || fieldProgress && !fieldProgress.isCurrent()
    || window.location.href !== startUrl)
    return { ...verificationResult, verificationStatus: "cancelled" };
  let submitStatus = {
    ...(0, _track.generateSubmitStatus)("filling", progressTracker, timing),
    oracleProgress: { stopReason: stopReason, ...verificationResult }
  };
  return (0, _messaging.sendToBackground)({
      name: "saveSubmitStatus",
      body: { status: "filling", submitStatus: submitStatus }
    })
    .catch(() => console.warn("[OracleCloud] progress report upload failed")),
    verificationResult
}
