import { readOracleCommittedTextInMainWorld } from "../oracle-committed-text";
const _default = async (req, res) => {
  const fallbackResponse = {
    committed: false
  };
  const body = req.body;
  const tabId = req.sender.tab?.id;
  const frameId = req.sender.frameId ?? 0;
  let isOracleCandidatePage = false;
  try {
    const senderUrl = new URL(req.sender.url ?? req.sender.tab?.url ?? "");
    isOracleCandidatePage = senderUrl.protocol === "https:" && !senderUrl.username && !senderUrl.password && senderUrl.hostname.endsWith(".oraclecloud.com") && senderUrl.pathname.startsWith("/hcmUI/CandidateExperience/");
  } catch {}
  if (!isOracleCandidatePage || !Number.isInteger(tabId) || !Number.isInteger(frameId) || frameId < 0 || typeof body?.id !== "string" || !body.id || body.id.length > 500 || typeof body?.name !== "string" || !body.name || body.name.length > 500 || typeof body?.value !== "string" || !body.value.trim() || body.value.length > 8000) {
    res.send(fallbackResponse);
    return;
  }
  try {
    const injectionResults = await chrome.scripting.executeScript({
      target: {
        tabId,
        frameIds: [frameId]
      },
      world: "MAIN",
      func: readOracleCommittedTextInMainWorld,
      args: [{
        id: body.id,
        name: body.name,
        value: body.value
      }]
    });
    res.send(injectionResults.find(injectionResult => injectionResult.frameId === frameId)?.result ?? fallbackResponse);
  } catch {
    res.send(fallbackResponse);
  }
};
export default _default;
