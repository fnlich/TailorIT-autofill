var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "CONTINUATION_KEY", () => CONTINUATION_KEY),
  parcelHelpers.export(exports, "saveContinuation", () => saveContinuation),
  parcelHelpers.export(exports, "clearContinuation", () => clearContinuation),
  parcelHelpers.export(exports, "takeContinuation", () => takeContinuation);
let CONTINUATION_KEY = "tailorit:jobcredits:pending",
  CONTINUATION_TTL_MS = 6e5;
function saveContinuation(storage, continuation) {
  try {
    storage.setItem(CONTINUATION_KEY, JSON.stringify(continuation))
  } catch {}
}
function clearContinuation(storage) {
  try {
    storage.removeItem(CONTINUATION_KEY)
  } catch {}
}
function takeContinuation(storage, url, signature, navigationType, now, identifySurvey) {
  let continuation;
  try {
    continuation = JSON.parse(storage.getItem(CONTINUATION_KEY) || "null")
  } catch {
    return clearContinuation(storage), null
  }
  return continuation
    ? (clearContinuation(storage),
      "reload" === navigationType
        || "back_forward" === navigationType
        || !signature
        || continuation.signature === signature
        || continuation.survey !== identifySurvey(url)
        || !Number.isFinite(continuation.at)
        || now < continuation.at
        || now - continuation.at >= CONTINUATION_TTL_MS)
      ? null
      : continuation
    : null
}
