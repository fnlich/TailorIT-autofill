require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
var _tabJobIdContext = require("~background/tabJobIdContext");
let _default = async(req, res) => {
  let tabId = req.sender?.tab?.id,
    currentUrl = req.body?.currentUrl,
    referrer = req.body?.referrer;
  if ("number" != typeof tabId || "string" != typeof currentUrl) {
    res.send({ jobId: null });
    return
  }
  res.send({
    jobId: (0, _tabJobIdContext.getTabJobIdForTab)({
      tabId: tabId,
      currentUrl: currentUrl,
      referrer: "string" == typeof referrer ? referrer : undefined,
      requireSamePath: req.body?.requireSamePath === true
    })
  })
};
exports.default = _default
