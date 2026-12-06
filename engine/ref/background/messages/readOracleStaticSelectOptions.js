require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
var _oracleStaticSelectOptions = require("~background/oracle-static-select-options");
let _default = async(req, res) => {
  let tabId = req.sender.tab?.id,
    frameId = req.sender.frameId ?? 0,
    body = req.body,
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
    || "string" != typeof body?.id
    || !body.id
    || body.id.length > 500
    || "string" != typeof body?.name
    || !body.name
    || body.name.length > 500
    || undefined !== body.readSelection && "boolean" != typeof body.readSelection
    || undefined !== body.blankInvalidCatalog && "boolean" != typeof body.blankInvalidCatalog
    || body.readSelection && body.blankInvalidCatalog) {
    res.send({ options: [] });
    return
  }
  try {
    let injectionResults = await chrome.scripting.executeScript({
      target: { tabId: tabId, frameIds: [frameId] },
      func: _oracleStaticSelectOptions.readOracleStaticSelectOptionsInMainWorld,
      args: [
        {
          id: body.id,
          name: body.name,
          ...body.readSelection ? { readSelection: true } : {},
          ...body.blankInvalidCatalog ? { blankInvalidCatalog: true } : {}
        }
      ],
      world: "MAIN"
    });
    res.send(injectionResults.find(injectionResult => injectionResult.frameId === frameId)?.result ?? { options: [] })
  } catch {
    res.send({ options: [] })
  }
};
exports.default = _default
