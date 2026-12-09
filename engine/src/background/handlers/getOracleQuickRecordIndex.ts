import { isOracleQuickRecordRequestUrl, getOracleQuickRecordRequestIdentity, getOracleQuickRecordIndexInMainWorld } from "../oracle-quick-record-index";
const _default = async (req, res) => {
  const tabId = req.sender.tab?.id;
  const frameId = req.sender.frameId ?? 0;
  const senderUrl = req.sender.url ?? req.sender.tab?.url;
  const body = req.body;
  const expectedUrl = body?.expectedUrl;
  if (!body || !Number.isInteger(tabId) || !Number.isInteger(frameId) || frameId < 0 || typeof expectedUrl !== "string" || typeof senderUrl !== "string" || !isOracleQuickRecordRequestUrl(expectedUrl, body) || getOracleQuickRecordRequestIdentity(senderUrl) !== getOracleQuickRecordRequestIdentity(expectedUrl)) {
    res.send(null);
    return;
  }
  try {
    const injectionResults = await chrome.scripting.executeScript({
      target: {
        tabId,
        frameIds: [frameId]
      },
      world: "MAIN",
      func: getOracleQuickRecordIndexInMainWorld,
      args: [{
        sectionNumber: body.sectionNumber,
        blockNumber: body.blockNumber,
        type: body.type,
        expectedUrl
      }]
    });
    const recordIndexResult = injectionResults.find(injectionResult => injectionResult.frameId === frameId)?.result;
    if (recordIndexResult && Number.isInteger(recordIndexResult.index) && Number.isInteger(recordIndexResult.count) && recordIndexResult.index >= 0 && recordIndexResult.index < recordIndexResult.count && recordIndexResult.count <= 32) res.send({
      index: recordIndexResult.index,
      count: recordIndexResult.count
    });else res.send(null);
  } catch {
    res.send(null);
  }
};
export default _default;
