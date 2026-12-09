import { readOracleConditionalQuestionInMainWorld } from "../oracle-conditional-question";
const _default = async (req, res) => {
  const tabId = req.sender.tab?.id;
  const frameId = req.sender.frameId ?? 0;
  const body = req.body;
  let isOracleCandidatePage = false;
  try {
    const senderUrl = new URL(req.sender.url ?? req.sender.tab?.url ?? "");
    isOracleCandidatePage = senderUrl.protocol === "https:" && !senderUrl.username && !senderUrl.password && senderUrl.hostname.endsWith(".oraclecloud.com") && senderUrl.pathname.includes("/CandidateExperience/");
  } catch {}
  if (!isOracleCandidatePage || !Number.isInteger(tabId) || !Number.isInteger(frameId) || frameId < 0 || typeof body?.blockId !== "string" || !/^\d{6,20}$/.test(body.blockId) || typeof body?.label !== "string" || !body.label.trim() || body.label.length > 8000 || !Array.isArray(body?.options) || (body.textFieldName !== undefined ? typeof body.textFieldName !== "string" || !/^\d{6,20}$/.test(body.textFieldName) || body.options.length !== 0 : body.options.length < 2) || body.options.length > 100 || body.options.some(option => typeof option !== "string" || !option.trim() || option.length > 500)) {
    res.send({
      hidden: false
    });
    return;
  }
  try {
    const injectionResults = await chrome.scripting.executeScript({
      target: {
        tabId,
        frameIds: [frameId]
      },
      world: "MAIN",
      func: readOracleConditionalQuestionInMainWorld,
      args: [{
        blockId: body.blockId,
        label: body.label,
        options: [...body.options],
        ...(body.textFieldName !== undefined ? {
          textFieldName: body.textFieldName
        } : {})
      }]
    });
    res.send({
      hidden: injectionResults.find(injectionResult => injectionResult.frameId === frameId)?.result?.hidden === true
    });
  } catch {
    res.send({
      hidden: false
    });
  }
};
export default _default;
