import { recoverOracleEmptyInlineTimelineInMainWorld } from "../oracle-empty-inline-timeline";
const _default = async (req, res) => {
  const fallbackResponse = {
    attempted: false,
    recovered: false
  };
  const tabId = req.sender.tab?.id;
  const frameId = req.sender.frameId ?? 0;
  try {
    const senderUrl = new URL(req.sender.url ?? req.sender.tab?.url ?? "");
    let pageUrl = senderUrl;
    if (req.body?.url !== senderUrl.href && frameId === 0 && req.sender.tab?.url === req.body?.url) {
      const bodyUrl = new URL(req.body.url);
      const getJobBasePath = pathname => pathname.match(/^(\/hcmUI\/CandidateExperience\/.*?\/(?:job\/[^/]+|jobs\/preview\/[^/]+))(?:\/(?:apply|easy-apply)(?:\/.*)?)?\/?$/)?.[1];
      const senderJobBasePath = getJobBasePath(senderUrl.pathname);
      if (!(bodyUrl.origin !== senderUrl.origin || !senderJobBasePath || senderJobBasePath !== getJobBasePath(bodyUrl.pathname) || senderUrl.username || senderUrl.password)) pageUrl = bodyUrl;
    }
    if (pageUrl.protocol !== "https:" || !pageUrl.hostname.endsWith(".oraclecloud.com") || pageUrl.username || pageUrl.password || !/^\/hcmUI\/CandidateExperience\/.*\/(?:apply|easy-apply)\/section\//.test(pageUrl.pathname) || req.body?.url !== pageUrl.href || !Number.isInteger(tabId) || !Number.isInteger(frameId) || frameId < 0 || req.body.mode !== undefined && !["inspect", "cancel", "remove-empty"].includes(req.body.mode) || req.body.mode === "remove-empty" && req.body.cardClass === undefined || req.body.cardClass !== undefined && req.body.mode !== "remove-empty" || req.body.cardClass !== undefined && (typeof req.body.cardClass !== "string" || !/^beautiful-timeline-item--educations__\d+$/.test(req.body.cardClass))) {
      res.send(fallbackResponse);
      return;
    }
    const scriptArgs = req.body.cardClass === undefined ? [pageUrl.href, req.body.mode ?? "cancel"] : [pageUrl.href, req.body.mode ?? "cancel", req.body.cardClass];
    const injectionResults = await chrome.scripting.executeScript({
      target: {
        tabId,
        frameIds: [frameId]
      },
      world: "MAIN",
      func: recoverOracleEmptyInlineTimelineInMainWorld,
      args: scriptArgs
    });
    res.send(injectionResults.find(injectionResult => injectionResult.frameId === frameId)?.result ?? fallbackResponse);
  } catch {
    res.send(fallbackResponse);
  }
};
export default _default;
