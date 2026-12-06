require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
var _oracleQuickRecordIndex = require("~background/oracle-quick-record-index");
let _default = async(req, res) => {
  let tabId = req.sender.tab?.id,
    frameId = req.sender.frameId ?? 0,
    senderUrl = req.sender.url ?? req.sender.tab?.url,
    body = req.body,
    expectedUrl = body?.expectedUrl;
  if (!body
    || !Number.isInteger(tabId)
    || !Number.isInteger(frameId)
    || frameId < 0
    || "string" != typeof expectedUrl
    || "string" != typeof senderUrl
    || !(0, _oracleQuickRecordIndex.isOracleQuickRecordRequestUrl)(expectedUrl, body)
    || (0,
      _oracleQuickRecordIndex.getOracleQuickRecordRequestIdentity)(senderUrl) !== (0,
      _oracleQuickRecordIndex.getOracleQuickRecordRequestIdentity)(expectedUrl)) {
    res.send(null);
    return
  }
  try {
    let injectionResults = await chrome.scripting.executeScript({
        target: { tabId: tabId, frameIds: [frameId] },
        world: "MAIN",
        func: _oracleQuickRecordIndex.getOracleQuickRecordIndexInMainWorld,
        args: [
          {
            sectionNumber: body.sectionNumber,
            blockNumber: body.blockNumber,
            type: body.type,
            expectedUrl: expectedUrl
          }
        ]
      }),
      recordIndexResult = injectionResults.find(injectionResult => injectionResult.frameId === frameId)?.result;
    recordIndexResult
      && Number.isInteger(recordIndexResult.index)
      && Number.isInteger(recordIndexResult.count)
      && recordIndexResult.index >= 0
      && recordIndexResult.index < recordIndexResult.count
      && recordIndexResult.count <= 32
      ? res.send({ index: recordIndexResult.index, count: recordIndexResult.count })
      : res.send(null)
  } catch {
    res.send(null)
  }
};
exports.default = _default
