require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
var _tabJobIdContext = require("~background/tabJobIdContext");
let _default = async(req, res) => {
  let tabId = req.sender?.tab?.id,
    jobId = req.body?.jobId,
    pageUrl = req.body?.pageUrl;
  if ("number" != typeof tabId || "string" != typeof jobId || "string" != typeof pageUrl) {
    res.send({ success: false });
    return
  }
  res.send({
    success: (0, _tabJobIdContext.setTabJobIdForTab)({ tabId: tabId, jobId: jobId, pageUrl: pageUrl })
  })
};
exports.default = _default
