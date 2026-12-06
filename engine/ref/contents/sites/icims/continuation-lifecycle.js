var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "runIcimsContinuation", () => runIcimsContinuation);
var _enums = require("~core/enums");
async function runIcimsContinuation(runContinuation, postMessageToParent, initialProgress) {
  postMessageToParent({
    type: _enums.MESSAGE_EVENTS.autoFillStartFromIframe,
    ...initialProgress ? { initialProgress: initialProgress } : {}
  });
  try {
    return await runContinuation()
  } finally {
    postMessageToParent({ type: _enums.MESSAGE_EVENTS.autoFillCompleteFromIframe })
  }
}
