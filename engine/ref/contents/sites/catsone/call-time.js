var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "CATSONE_CALL_TIME_DESCRIPTION",
    () => CATSONE_CALL_TIME_DESCRIPTION
  ),
  parcelHelpers.export(exports, "isCatsoneCallTimeLabel", () => isCatsoneCallTimeLabel),
  parcelHelpers.export(exports, "isCatsonePhoneNumberAnswer", () => isCatsonePhoneNumberAnswer);
let CATSONE_CALL_TIME_DESCRIPTION = "This asks for a preferred time to contact the candidate, not a phone number. Return only an explicitly provided availability time or time window, including timezone if provided. Do not invent availability.";
function isCatsoneCallTimeLabel(label) {
  return /^best time to call\s*[:*]?$/i.test(label.trim())
}
function isCatsonePhoneNumberAnswer(answer) {
  let text = String(answer ?? "").trim();
  return /^[+\d\s().-]+$/.test(text) && text.replace(/\D/g, "").length >= 7
}
