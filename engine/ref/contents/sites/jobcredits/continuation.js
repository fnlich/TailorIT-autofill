var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "CONTINUATION_KEY", () => _continuation.CONTINUATION_KEY),
  parcelHelpers.export(exports, "saveContinuation", () => _continuation.saveContinuation),
  parcelHelpers.export(exports, "clearContinuation", () => _continuation.clearContinuation),
  parcelHelpers.export(exports, "surveyIdentity", () => surveyIdentity),
  parcelHelpers.export(exports, "takeContinuation", () => takeContinuation2);
var _continuation = require("~contents/sites/native-questionnaire/continuation"),
  _route = require("./route");
function surveyIdentity(url) {
  if (!(0, _route.isJobCreditsQuestionnaire)(url)) return null;
  let parsedUrl = new URL(url),
    surveyArg = parsedUrl.searchParams.get("arg");
  return surveyArg ? `${parsedUrl.origin}:${surveyArg}` : null
}
function takeContinuation2(storage, url, signature, navigationType, now = Date.now()) {
  return (0, _continuation.takeContinuation)(
    storage,
    url,
    signature,
    navigationType,
    now,
    surveyIdentity
  )
}
