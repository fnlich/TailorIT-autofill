import { readOracleSavedEmploymentInMainWorld } from "../oracle-saved-employment";
const _default = async (req, res) => {
  const fallbackResponse = {
    ready: false,
    rows: []
  };
  const tabId = req.sender.tab?.id;
  const frameId = req.sender.frameId ?? 0;
  try {
    const senderUrl = new URL(req.sender.url ?? req.sender.tab?.url ?? "");
    if (senderUrl.protocol !== "https:" || !senderUrl.hostname.endsWith(".oraclecloud.com") || !senderUrl.pathname.startsWith("/hcmUI/CandidateExperience/") || senderUrl.username || senderUrl.password || !Number.isInteger(tabId) || !Number.isInteger(frameId) || frameId < 0) {
      res.send(fallbackResponse);
      return;
    }
    const injectionResults = await chrome.scripting.executeScript({
      target: {
        tabId,
        frameIds: [frameId]
      },
      world: "MAIN",
      func: readOracleSavedEmploymentInMainWorld
    });
    res.send(injectionResults[0]?.result ?? fallbackResponse);
  } catch {
    res.send(fallbackResponse);
  }
};
export default _default;
