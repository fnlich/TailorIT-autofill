require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
var _delay = require("./delay"),
  _cancellation = require("~contents/methods/cancellation");
async function _default(getTarget, shouldAbort = () => false, maxAttempts = 15) {
  let attempt = 0, target = null;
  for ((0, _cancellation.checkpoint)(); attempt < maxAttempts;) {
    (0, _cancellation.checkpoint)();
    let isAborted = shouldAbort?.();
    if ((0, _cancellation.checkpoint)(), isAborted) return null;
    if (target = getTarget(), (0, _cancellation.checkpoint)(), target) break;
    await (0, _delay.delay)(100), attempt += 1
  }
  return target
}
exports.default = _default
