var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "icimsTabContinuationKey", () => icimsTabContinuationKey),
  parcelHelpers.export(
    exports,
    "createIcimsTabContinuationHandler",
    () => createIcimsTabContinuationHandler
  );
var _jobDetailContinuation = require("../contents/sites/icims/job-detail-continuation"),
  _icimsAuth = require("../core/icims-auth"),
  _icimsSubmitRequest = require("../core/icims-submit-request");
let icimsTabContinuationKey = tabId => `icims-tab-continue:${tabId}`;
function isIcimsTenantUrl(url) {
  try {
    let parsedUrl = new URL(url);
    return "https:" === parsedUrl.protocol
      && !parsedUrl.port
      && !parsedUrl.username
      && !parsedUrl.password
      && /^[a-z0-9-]+\.icims\.com$/.test(parsedUrl.hostname)
      && "login.icims.com" !== parsedUrl.hostname
  } catch {
    return false
  }
}
function createIcimsTabContinuationHandler(deps) {
  let pendingByTab = new Map;
  return async(message, sender) => {
    let invalidSender = senderIssue => ({ success: false, reason: "invalid-sender", senderIssue: senderIssue });
    if (sender.id !== deps.extensionId) return invalidSender("extension");
    if (!Number.isInteger(sender.tab?.id)) return invalidSender("tab");
    let isSenderVerified = false;
    if (!sender.url || !isIcimsTenantUrl(sender.url)) {
      let isBlankUrl = !sender.url || ["about:blank", "chrome://newtab/", "chrome://new-tab-page/"].includes(sender.url);
      if (!isBlankUrl) return invalidSender("url");
      if (!sender.documentId || !Number.isInteger(sender.frameId) || !deps.getTabUrl || !deps.getFrames)
        return invalidSender("missing-document-proof");
      try {
        let liveTabUrl = await deps.getTabUrl(sender.tab.id),
          frames = await deps.getFrames(sender.tab.id),
          topFrames = frames.filter(frame => 0 === frame.frameId && -1 === frame.parentFrameId),
          senderFrames = frames.filter(frame => frame.frameId === sender.frameId),
          liveTabIdentity = liveTabUrl && (0, _icimsAuth.icimsApplicationIdentity)(liveTabUrl);
        if (!liveTabIdentity
          || "job" === liveTabIdentity.step
          || 1 !== topFrames.length
          || topFrames[0].url !== liveTabUrl
          || 1 !== senderFrames.length
          || senderFrames[0].documentId !== sender.documentId
          || !isIcimsTenantUrl(senderFrames[0].url))
          return invalidSender("live-document");
        let liveFrameIdentity = (0, _icimsAuth.icimsApplicationIdentity)(senderFrames[0].url);
        if (liveFrameIdentity
          ? liveFrameIdentity.origin !== liveTabIdentity.origin || liveFrameIdentity.jobId !== liveTabIdentity.jobId
          : !(0, _icimsSubmitRequest.isIcimsPacketLeaf)(liveTabUrl, senderFrames[0].url))
          return invalidSender("live-application");
        let framesById = new Map(frames.map(frame => [frame.frameId, frame])),
          visitedFrameIds = new Set,
          currentFrame = senderFrames[0];
        for (; 0 !== currentFrame.frameId && !visitedFrameIds.has(currentFrame.frameId);) {
          visitedFrameIds.add(currentFrame.frameId);
          let parentFrame = framesById.get(currentFrame.parentFrameId);
          if (!parentFrame) return invalidSender("frame-ancestry");
          currentFrame = parentFrame
        }
        if (0 !== currentFrame.frameId) return invalidSender("frame-ancestry");
        sender = { ...sender, url: senderFrames[0].url, tab: { ...sender.tab, url: liveTabUrl } },
          isSenderVerified = true
      } catch {
        return invalidSender("document-lookup")
      }
    }
    let tabId = sender.tab.id,
      storageKey = icimsTabContinuationKey(tabId),
      handle = async() => {
        let now = (deps.now ?? Date.now)();
        if ("cancel" === message.action) return await deps.storage.remove(storageKey), { success: true };
        let tabIdentity = (0, _icimsAuth.icimsApplicationIdentity)(sender.tab?.url || ""),
          senderIdentity = (0, _icimsAuth.icimsApplicationIdentity)(sender.url);
        if (!tabIdentity || "job" === tabIdentity.step || senderIdentity && senderIdentity.jobId !== tabIdentity.jobId)
          return { success: false, reason: "unrelated-application" };
        let senderUrl = new URL(sender.url);
        if (/\/(?:review|submit|complete|completed|confirmation|finish|success|thank-you)\/?$/i.test(senderUrl.pathname))
          return await deps.storage.remove(storageKey),
            { success: false, reason: "final-step" };
        if ("arm" === message.action) {
          if (!message.context
            || "boolean" != typeof message.context.fromAgent
            || "boolean" != typeof message.context.disableUploadResume
            || !message.signature)
            return { success: false, reason: "invalid-context" };
          let existingIntent = await deps.storage.get(storageKey);
          if (existingIntent
            && existingIntent.documentId === sender.documentId
            && existingIntent.sourceUrl === sender.url
            && existingIntent.signature === message.signature
            && now - existingIntent.createdAt < 6e5)
            return { success: true, token: existingIntent.token };
          let intent = {
            context: message.context,
            jobId: tabIdentity.jobId,
            sourceUrl: sender.url,
            documentId: sender.documentId,
            signature: message.signature,
            createdAt: now,
            token: crypto.randomUUID()
          };
          return await deps.storage.set(storageKey, intent),
            { success: true, token: intent.token }
        }
        let storedIntent = await deps.storage.get(storageKey);
        if (!storedIntent) return { success: false, reason: "no-intent" };
        if (now - storedIntent.createdAt < 0 || now - storedIntent.createdAt >= 6e5 || storedIntent.jobId !== tabIdentity.jobId)
          return await deps.storage.remove(storageKey),
            { success: false, reason: "expired-or-other-job" };
        let sourceUrl = new URL(storedIntent.sourceUrl),
          isPacketTransition = sourceUrl.origin === senderUrl.origin
            && (0, _icimsSubmitRequest.isIcimsPacketDocumentUrl)(sourceUrl.href)
            && (0, _icimsSubmitRequest.isIcimsPacketDocumentUrl)(senderUrl.href);
        return sourceUrl.origin === senderUrl.origin
          && (isPacketTransition
            ? !message.signature
              || function (storedSignature, currentSignature) {
                if (storedSignature === currentSignature) return true;
                let normalizeSignature = signature => {
                    try {
                      let parsed = JSON.parse(signature || "null");
                      if (!Array.isArray(parsed?.[1])) return null;
                      let fieldKeys = parsed[1].flatMap(section => Array.isArray(section?.[1])
                        ? section[1].flatMap(field => !Array.isArray(field) || field.length < 4 || /^(hidden|submit|button)$/i.test(String(field[3]))
                          ? []
                          : [
                            JSON.stringify(field.map(part => "string" == typeof part ? part.replace(/^icims_\d+_/, "icims_ROW_") : part))
                          ])
                        : []);
                      return fieldKeys.length ? JSON.stringify([parsed[0], [...new Set(fieldKeys)].sort()]) : null
                    } catch {
                      return null
                    }
                  },
                  normalizedStored = normalizeSignature(storedSignature),
                  normalizedCurrent = normalizeSignature(currentSignature);
                return null !== normalizedStored && normalizedStored === normalizedCurrent
              }(
                storedIntent.signature,
                message.signature
              )
            : sourceUrl.pathname === senderUrl.pathname
              && (!message.signature
                || (0, _jobDetailContinuation.isIcimsSameContinuationStep)(
                  storedIntent.signature ?? undefined,
                  message.signature
                )))
          ? { success: false, reason: "unchanged-step" }
          : "peek" === message.action
            ? { success: true, token: storedIntent.token }
            : "consume" === message.action && message.token === storedIntent.token && message.signature
              ? (await deps.storage.remove(storageKey),
                { success: true, context: storedIntent.context })
              : { success: false, reason: "stale-claim" }
      },
      task = (pendingByTab.get(tabId) ?? Promise.resolve())
        .catch(() => {})
        .then(handle)
        .catch(() => ({ success: false, reason: "storage-unavailable" }));
    pendingByTab.set(tabId, task);
    try {
      let result = await task;
      return isSenderVerified ? { ...result, senderVerified: true } : result
    } finally {
      pendingByTab.get(tabId) === task && pendingByTab.delete(tabId)
    }
  }
}
