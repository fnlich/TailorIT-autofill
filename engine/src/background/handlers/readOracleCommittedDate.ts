import { readOracleCommittedDateInMainWorld } from "../oracle-committed-date";
const _default = async (req, res) => {
  const tabId = req.sender.tab?.id;
  const frameId = req.sender.frameId ?? 0;
  const dateField = req.body;
  let isOracleCandidatePage = false;
  try {
    const senderUrl = new URL(req.sender.url ?? req.sender.tab?.url ?? "");
    isOracleCandidatePage = senderUrl.protocol === "https:" && !senderUrl.username && !senderUrl.password && senderUrl.hostname.endsWith(".oraclecloud.com") && senderUrl.pathname.includes("/CandidateExperience/");
  } catch {}
  if (!isOracleCandidatePage || !Number.isInteger(tabId) || !Number.isInteger(frameId) || frameId < 0 || typeof dateField?.id !== "string" || !dateField.id || dateField.id.length > 500 || typeof dateField?.name !== "string" || !dateField.name || dateField.name.length > 500) {
    res.send({
      committed: false
    });
    return;
  }
  try {
    const injectionResults = await chrome.scripting.executeScript({
      target: {
        tabId,
        frameIds: [frameId]
      },
      func: readOracleCommittedDateInMainWorld,
      args: [{
        id: dateField.id,
        name: dateField.name
      }],
      world: "MAIN"
    });
    res.send(injectionResults.find(injectionResult => injectionResult.frameId === frameId)?.result ?? {
      committed: false
    });
  } catch {
    res.send({
      committed: false
    });
  }
};
export default _default;
