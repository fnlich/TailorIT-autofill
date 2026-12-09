import { readRipplingGooglePlacesReadinessInMainWorld } from "../rippling-google-places-readiness";
const _default = async (req, res) => {
  const notReadyResponse = {
    ready: false
  };
  const tabId = req.sender.tab?.id;
  const frameId = req.sender.frameId ?? 0;
  let isRipplingApplyPage = false;
  try {
    const senderUrl = new URL(req.sender.url ?? req.sender.tab?.url ?? "");
    isRipplingApplyPage = senderUrl.protocol === "https:" && !senderUrl.username && !senderUrl.password && senderUrl.hostname === "ats.rippling.com" && /\/jobs\/[^/]+\/apply(?:\/|$)/.test(senderUrl.pathname);
  } catch {}
  if (!isRipplingApplyPage || !Number.isInteger(tabId) || !Number.isInteger(frameId) || frameId < 0) {
    res.send(notReadyResponse);
    return;
  }
  try {
    const injectionResults = await chrome.scripting.executeScript({
      target: {
        tabId,
        frameIds: [frameId]
      },
      world: "MAIN",
      func: readRipplingGooglePlacesReadinessInMainWorld
    });
    res.send({
      ready: injectionResults.find(injectionResult => injectionResult.frameId === frameId)?.result?.ready === true
    });
  } catch {
    res.send(notReadyResponse);
  }
};
export default _default;
