require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
var _oracleEmptyInlineTimeline = require("~background/oracle-empty-inline-timeline");
let _default = async(req, res) => {
  let fallbackResponse = { attempted: false, recovered: false },
    tabId = req.sender.tab?.id,
    frameId = req.sender.frameId ?? 0;
  try {
    let senderUrl = new URL(req.sender.url ?? req.sender.tab?.url ?? ""),
      pageUrl = senderUrl;
    if (req.body?.url !== senderUrl.href && 0 === frameId && req.sender.tab?.url === req.body?.url) {
      let bodyUrl = new URL(req.body.url),
        getJobBasePath = pathname => pathname.match(/^(\/hcmUI\/CandidateExperience\/.*?\/(?:job\/[^/]+|jobs\/preview\/[^/]+))(?:\/(?:apply|easy-apply)(?:\/.*)?)?\/?$/)?.[1],
        senderJobBasePath = getJobBasePath(senderUrl.pathname);
      bodyUrl.origin !== senderUrl.origin
        || !senderJobBasePath
        || senderJobBasePath !== getJobBasePath(bodyUrl.pathname)
        || senderUrl.username
        || senderUrl.password
        || (pageUrl = bodyUrl)
    }
    if ("https:" !== pageUrl.protocol
      || !pageUrl.hostname.endsWith(".oraclecloud.com")
      || pageUrl.username
      || pageUrl.password
      || !/^\/hcmUI\/CandidateExperience\/.*\/(?:apply|easy-apply)\/section\//.test(pageUrl.pathname)
      || req.body?.url !== pageUrl.href
      || !Number.isInteger(tabId)
      || !Number.isInteger(frameId)
      || frameId < 0
      || undefined !== req.body.mode && !["inspect", "cancel", "remove-empty"].includes(req.body.mode)
      || "remove-empty" === req.body.mode && undefined === req.body.cardClass
      || undefined !== req.body.cardClass && "remove-empty" !== req.body.mode
      || undefined !== req.body.cardClass
        && ("string" != typeof req.body.cardClass || !/^beautiful-timeline-item--educations__\d+$/.test(req.body.cardClass))) {
      res.send(fallbackResponse);
      return
    }
    let scriptArgs = undefined === req.body.cardClass
        ? [pageUrl.href, req.body.mode ?? "cancel"]
        : [pageUrl.href, req.body.mode ?? "cancel", req.body.cardClass],
      injectionResults = await chrome.scripting.executeScript({
        target: { tabId: tabId, frameIds: [frameId] },
        world: "MAIN",
        func: _oracleEmptyInlineTimeline.recoverOracleEmptyInlineTimelineInMainWorld,
        args: scriptArgs
      });
    res.send(injectionResults.find(injectionResult => injectionResult.frameId === frameId)?.result ?? fallbackResponse)
  } catch {
    res.send(fallbackResponse)
  }
};
exports.default = _default
