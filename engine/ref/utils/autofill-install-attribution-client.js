var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "acceptAutofillInstallAttribution",
    () => acceptAutofillInstallAttribution
  ),
  parcelHelpers.export(
    exports,
    "flushAutofillInstallAttribution",
    () => flushAutofillInstallAttribution
  ),
  parcelHelpers.export(
    exports,
    "reportAutofillFirstUseAttribution",
    () => reportAutofillFirstUseAttribution
  ),
  parcelHelpers.export(
    exports,
    "reportAutofillFirstUseIfSuccessful",
    () => reportAutofillFirstUseIfSuccessful
  ),
  parcelHelpers.export(
    exports,
    "sendAutofillAnswerPairWithAttribution",
    () => sendAutofillAnswerPairWithAttribution
  );
var _messaging = require("@plasmohq/messaging"),
  _autofillCompletion = require("./autofill-completion");
async function acceptAutofillInstallAttribution(record) {
  let response = await (0, _messaging.sendToBackground)({ name: "acceptAutofillInstallAttribution", body: { record: record } });
  return response?.accepted === true
}
async function flushAutofillInstallAttribution() {
  let response = await (0, _messaging.sendToBackground)({ name: "flushAutofillInstallAttribution" });
  return response?.committed === true
}
async function reportAutofillFirstUseAttribution() {
  await (0, _messaging.sendToBackground)({ name: "reportAutofillFirstUseAttribution" })
}
async function reportAutofillFirstUseIfSuccessful(completionResult, reportFirstUse = reportAutofillFirstUseAttribution) {
  return !!(0, _autofillCompletion.isSuccessfulAutofillCompletion)(completionResult) && (await reportFirstUse(), true)
}
async function sendAutofillAnswerPairWithAttribution(payload) {
  await (0, _messaging.sendToBackground)({ name: "postAutofillAnswerPairAttributed", body: { payload: payload } })
}
