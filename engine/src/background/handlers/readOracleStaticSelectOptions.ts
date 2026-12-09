import { readOracleStaticSelectOptionsInMainWorld } from "../oracle-static-select-options";
const _default = async (req, res) => {
  const tabId = req.sender.tab?.id;
  const frameId = req.sender.frameId ?? 0;
  const body = req.body;
  let isOracleCandidatePage = false;
  try {
    const senderUrl = new URL(req.sender.url ?? req.sender.tab?.url ?? "");
    isOracleCandidatePage = senderUrl.protocol === "https:" && !senderUrl.username && !senderUrl.password && senderUrl.hostname.endsWith(".oraclecloud.com") && senderUrl.pathname.includes("/CandidateExperience/");
  } catch {}
  if (!isOracleCandidatePage || !Number.isInteger(tabId) || !Number.isInteger(frameId) || frameId < 0 || typeof body?.id !== "string" || !body.id || body.id.length > 500 || typeof body?.name !== "string" || !body.name || body.name.length > 500 || body.readSelection !== undefined && typeof body.readSelection !== "boolean" || body.blankInvalidCatalog !== undefined && typeof body.blankInvalidCatalog !== "boolean" || body.readSelection && body.blankInvalidCatalog) {
    res.send({
      options: []
    });
    return;
  }
  try {
    const injectionResults = await chrome.scripting.executeScript({
      target: {
        tabId,
        frameIds: [frameId]
      },
      func: readOracleStaticSelectOptionsInMainWorld,
      args: [{
        id: body.id,
        name: body.name,
        ...(body.readSelection ? {
          readSelection: true
        } : {}),
        ...(body.blankInvalidCatalog ? {
          blankInvalidCatalog: true
        } : {})
      }],
      world: "MAIN"
    });
    res.send(injectionResults.find(injectionResult => injectionResult.frameId === frameId)?.result ?? {
      options: []
    });
  } catch {
    res.send({
      options: []
    });
  }
};
export default _default;
