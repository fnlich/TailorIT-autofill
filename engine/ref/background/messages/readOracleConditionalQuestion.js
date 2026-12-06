require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
var _oracleConditionalQuestion = require("~background/oracle-conditional-question");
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
    || "string" != typeof body?.blockId
    || !/^\d{6,20}$/.test(body.blockId)
    || "string" != typeof body?.label
    || !body.label.trim()
    || body.label.length > 8e3
    || !Array.isArray(body?.options)
    || (undefined !== body.textFieldName
      ? "string" != typeof body.textFieldName || !/^\d{6,20}$/.test(body.textFieldName) || 0 !== body.options.length
      : body.options.length < 2)
    || body.options.length > 100
    || body.options.some(option => "string" != typeof option || !option.trim() || option.length > 500)) {
    res.send({ hidden: false });
    return
  }
  try {
    let injectionResults = await chrome.scripting.executeScript({
      target: { tabId: tabId, frameIds: [frameId] },
      world: "MAIN",
      func: _oracleConditionalQuestion.readOracleConditionalQuestionInMainWorld,
      args: [
        {
          blockId: body.blockId,
          label: body.label,
          options: [...body.options],
          ...undefined !== body.textFieldName ? { textFieldName: body.textFieldName } : {}
        }
      ]
    });
    res.send({
      hidden: injectionResults.find(injectionResult => injectionResult.frameId === frameId)?.result?.hidden === true
    })
  } catch {
    res.send({ hidden: false })
  }
};
exports.default = _default
