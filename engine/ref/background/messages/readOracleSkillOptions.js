require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
var _oracleSkillOptions = require("~background/oracle-skill-options");
let _default = async(req, res) => {
  let tabId = req.sender.tab?.id, frameId = req.sender.frameId ?? 0;
  try {
    let senderUrl = new URL(req.sender.url ?? req.sender.tab?.url ?? "");
    if ("https:" !== senderUrl.protocol
      || !senderUrl.pathname.startsWith("/hcmUI/CandidateExperience/")
      || senderUrl.username
      || senderUrl.password
      || !Number.isInteger(tabId)
      || !Number.isInteger(frameId)
      || frameId < 0) {
      res.send({ options: [] });
      return
    }
    let injectionResults = await chrome.scripting.executeScript({
      target: { tabId: tabId, frameIds: [frameId] },
      world: "MAIN",
      func: _oracleSkillOptions.readOracleSkillOptionsInMainWorld
    });
    res.send(injectionResults[0]?.result ?? { options: [] })
  } catch {
    res.send({ options: [] })
  }
};
exports.default = _default
