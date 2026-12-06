require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
var _oracleSavedEducation = require("~background/oracle-saved-education");
let _default = async(req, res) => {
  let fallbackResponse = { ready: false, rows: [] },
    tabId = req.sender.tab?.id,
    frameId = req.sender.frameId ?? 0;
  try {
    let senderUrl = new URL(req.sender.url ?? req.sender.tab?.url ?? "");
    if ("https:" !== senderUrl.protocol
      || !senderUrl.pathname.startsWith("/hcmUI/CandidateExperience/")
      || senderUrl.username
      || senderUrl.password
      || !Number.isInteger(tabId)
      || !Number.isInteger(frameId)
      || frameId < 0) {
      res.send(fallbackResponse);
      return
    }
    let injectionResults = await chrome.scripting.executeScript({
      target: { tabId: tabId, frameIds: [frameId] },
      world: "MAIN",
      func: _oracleSavedEducation.readOracleSavedEducationInMainWorld
    });
    res.send(injectionResults[0]?.result ?? fallbackResponse)
  } catch {
    res.send(fallbackResponse)
  }
};
exports.default = _default
