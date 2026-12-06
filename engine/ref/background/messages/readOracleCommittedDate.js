require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
var _oracleCommittedDate = require("~background/oracle-committed-date");
let _default = async(req, res) => {
  let tabId = req.sender.tab?.id,
    frameId = req.sender.frameId ?? 0,
    dateField = req.body,
    isOracleCandidatePage = false;
  try {
    let senderUrl = new URL(req.sender.url ?? req.sender.tab?.url ?? "");
    isOracleCandidatePage = "https:" === senderUrl.protocol
      && !senderUrl.username
      && !senderUrl.password
      && senderUrl.hostname.endsWith(".oraclecloud.com")
      && senderUrl.pathname.includes("/CandidateExperience/")
  } catch {}
  if (!isOracleCandidatePage
    || !Number.isInteger(tabId)
    || !Number.isInteger(frameId)
    || frameId < 0
    || "string" != typeof dateField?.id
    || !dateField.id
    || dateField.id.length > 500
    || "string" != typeof dateField?.name
    || !dateField.name
    || dateField.name.length > 500) {
    res.send({ committed: false });
    return
  }
  try {
    let injectionResults = await chrome.scripting.executeScript({
      target: { tabId: tabId, frameIds: [frameId] },
      func: _oracleCommittedDate.readOracleCommittedDateInMainWorld,
      args: [{ id: dateField.id, name: dateField.name }],
      world: "MAIN"
    });
    res.send(injectionResults.find(injectionResult => injectionResult.frameId === frameId)?.result ?? { committed: false })
  } catch {
    res.send({ committed: false })
  }
};
exports.default = _default
