import { waitForOracleProfileItemReadyInMainWorld } from "../oracle-profile-item-ready";
const _default = async (req, res) => {
  const tabId = req.sender.tab?.id;
  const frameId = req.sender.frameId ?? 0;
  const waitRequest = req.body;
  let isOracleCandidatePage = false;
  try {
    const senderUrl = new URL(req.sender.url ?? req.sender.tab?.url ?? "");
    isOracleCandidatePage = senderUrl.protocol === "https:" && senderUrl.pathname.startsWith("/hcmUI/CandidateExperience/") && !senderUrl.username && !senderUrl.password;
  } catch {}
  if (!isOracleCandidatePage || !Number.isInteger(tabId) || !Number.isInteger(frameId) || frameId < 0 || !waitRequest || !["education", "experience"].includes(waitRequest.kind) || !["add", "closed"].includes(waitRequest.phase) || !Number.isFinite(waitRequest.timeoutMs) || waitRequest.timeoutMs < 0 || waitRequest.timeoutMs > 10000 || waitRequest.buttonId !== undefined && (typeof waitRequest.buttonId !== "string" || waitRequest.buttonId.length > 200)) {
    res.send({
      ready: false,
      managed: true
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
      func: waitForOracleProfileItemReadyInMainWorld,
      args: [waitRequest]
    });
    res.send(injectionResults[0]?.result ?? {
      ready: false,
      managed: true
    });
  } catch {
    res.send({
      ready: false,
      managed: true
    });
  }
};
export default _default;
