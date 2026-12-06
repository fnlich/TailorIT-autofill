require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
var _icimsTabContinuationRuntime = require("../icims-tab-continuation-runtime");
let _default = async(req, res) => {
  res.send(await (0, _icimsTabContinuationRuntime.handleIcimsTabContinuation)(req.body, req.sender ?? {}))
};
exports.default = _default
