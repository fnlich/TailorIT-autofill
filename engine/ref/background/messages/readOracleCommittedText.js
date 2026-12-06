require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
var _oracleCommittedText = require("~background/oracle-committed-text");
let _default = async(req, res) => {
  let fallbackResponse = { committed: false },
    body = req.body,
    tabId = req.sender.tab?.id,
    frameId = req.sender.frameId ?? 0,
    isOracleCandidatePage = false;
  try {
    let senderUrl = new URL(req.sender.url ?? req.sender.tab?.url ?? "");
    isOracleCandidatePage = "https:" === senderUrl.protocol
      && !senderUrl.username
      && !senderUrl.password
      && senderUrl.hostname.endsWith(".oraclecloud.com")
      && senderUrl.pathname.startsWith("/hcmUI/CandidateExperience/")
  } catch {}
  if (!isOracleCandidatePage
    || !Number.isInteger(tabId)
    || !Number.isInteger(frameId)
    || frameId < 0
    || "string" != typeof body?.id
    || !body.id
    || body.id.length > 500
    || "string" != typeof body?.name
    || !body.name
    || body.name.length > 500
    || "string" != typeof body?.value
    || !body.value.trim()
    || body.value.length > 8e3) {
    res.send(fallbackResponse);
    return
  }
  try {
    let injectionResults = await chrome.scripting.executeScript({
      target: { tabId: tabId, frameIds: [frameId] },
      world: "MAIN",
      func: _oracleCommittedText.readOracleCommittedTextInMainWorld,
      args: [{ id: body.id, name: body.name, value: body.value }]
    });
    res.send(injectionResults.find(injectionResult => injectionResult.frameId === frameId)?.result ?? fallbackResponse)
  } catch {
    res.send(fallbackResponse)
  }
};
exports.default = _default
