var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "waitForOracleProfileItemReady",
    () => waitForOracleProfileItemReady
  );
var _messaging = require("@plasmohq/messaging"),
  _cancellation = require("~contents/methods/cancellation");
async function waitForOracleProfileItemReady(kind, phase, buttonId) {
  let response;
  (0, _cancellation.checkpoint)();
  try {
    response = await (0, _messaging.sendToBackground)({
      name: "waitForOracleProfileItemReady",
      body: {
        kind: kind,
        phase: phase,
        buttonId: buttonId,
        timeoutMs: "add" === phase ? 1e4 : 5e3
      }
    })
  } catch {}
  return (0, _cancellation.checkpoint)(), response?.ready === true
}
