require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
var _ripplingGooglePlacesReadiness = require("~background/rippling-google-places-readiness");
let _default = async(req, res) => {
  let notReadyResponse = { ready: false },
    tabId = req.sender.tab?.id,
    frameId = req.sender.frameId ?? 0,
    isRipplingApplyPage = false;
  try {
    let senderUrl = new URL(req.sender.url ?? req.sender.tab?.url ?? "");
    isRipplingApplyPage = "https:" === senderUrl.protocol
      && !senderUrl.username
      && !senderUrl.password
      && "ats.rippling.com" === senderUrl.hostname
      && /\/jobs\/[^/]+\/apply(?:\/|$)/.test(senderUrl.pathname)
  } catch {}
  if (!isRipplingApplyPage || !Number.isInteger(tabId) || !Number.isInteger(frameId) || frameId < 0) {
    res.send(notReadyResponse);
    return
  }
  try {
    let injectionResults = await chrome.scripting.executeScript({
      target: { tabId: tabId, frameIds: [frameId] },
      world: "MAIN",
      func: _ripplingGooglePlacesReadiness.readRipplingGooglePlacesReadinessInMainWorld
    });
    res.send({
      ready: injectionResults.find(injectionResult => injectionResult.frameId === frameId)?.result?.ready === true
    })
  } catch {
    res.send(notReadyResponse)
  }
};
exports.default = _default
