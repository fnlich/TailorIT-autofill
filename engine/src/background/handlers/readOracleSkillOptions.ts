import { readOracleSkillOptionsInMainWorld } from "../oracle-skill-options";
const _default = async (req, res) => {
  const tabId = req.sender.tab?.id;
  const frameId = req.sender.frameId ?? 0;
  try {
    const senderUrl = new URL(req.sender.url ?? req.sender.tab?.url ?? "");
    if (senderUrl.protocol !== "https:" || !senderUrl.pathname.startsWith("/hcmUI/CandidateExperience/") || senderUrl.username || senderUrl.password || !Number.isInteger(tabId) || !Number.isInteger(frameId) || frameId < 0) {
      res.send({
        options: []
      });
      return;
    }
    const injectionResults = await chrome.scripting.executeScript({
      target: {
        tabId,
        frameIds: [frameId]
      },
      world: "MAIN",
      func: readOracleSkillOptionsInMainWorld
    });
    res.send(injectionResults[0]?.result ?? {
      options: []
    });
  } catch {
    res.send({
      options: []
    });
  }
};
export default _default;
