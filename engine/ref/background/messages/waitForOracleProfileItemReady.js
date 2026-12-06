require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
var _oracleProfileItemReady = require("~background/oracle-profile-item-ready");
let _default = async(req, res) => {
  let tabId = req.sender.tab?.id,
    frameId = req.sender.frameId ?? 0,
    waitRequest = req.body,
    isOracleCandidatePage = false;
  try {
    let senderUrl = new URL(req.sender.url ?? req.sender.tab?.url ?? "");
    isOracleCandidatePage = "https:" === senderUrl.protocol
      && senderUrl.pathname.startsWith("/hcmUI/CandidateExperience/")
      && !senderUrl.username
      && !senderUrl.password
  } catch {}
  if (!isOracleCandidatePage
    || !Number.isInteger(tabId)
    || !Number.isInteger(frameId)
    || frameId < 0
    || !waitRequest
    || !["education", "experience"].includes(waitRequest.kind)
    || !["add", "closed"].includes(waitRequest.phase)
    || !Number.isFinite(waitRequest.timeoutMs)
    || waitRequest.timeoutMs < 0
    || waitRequest.timeoutMs > 1e4
    || undefined !== waitRequest.buttonId && ("string" != typeof waitRequest.buttonId || waitRequest.buttonId.length > 200)) {
    res.send({ ready: false, managed: true });
    return
  }
  try {
    let injectionResults = await chrome.scripting.executeScript({
      target: { tabId: tabId, frameIds: [frameId] },
      world: "MAIN",
      func: _oracleProfileItemReady.waitForOracleProfileItemReadyInMainWorld,
      args: [waitRequest]
    });
    res.send(injectionResults[0]?.result ?? { ready: false, managed: true })
  } catch {
    res.send({ ready: false, managed: true })
  }
};
exports.default = _default
