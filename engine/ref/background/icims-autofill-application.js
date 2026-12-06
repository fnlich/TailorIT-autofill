var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "createIcimsAutofillApplicationResolver",
    () => createIcimsAutofillApplicationResolver
  );
var _icimsAuth = require("../core/icims-auth"),
  _icimsSubmitRequest = require("../core/icims-submit-request");
function resolveApplicationIdentity(url) {
  let applicationIdentity = (0, _icimsAuth.icimsApplicationIdentity)(url),
    jobFrameIdentity = (0, _icimsSubmitRequest.getIcimsJobFrameIdentity)(url),
    jobId = applicationIdentity?.jobId ?? jobFrameIdentity?.job;
  return jobId && /^[1-9]\d*$/.test(jobId) ? {
    origin: applicationIdentity?.origin ?? jobFrameIdentity.origin,
    jobId: jobId
  } : null
}
function createIcimsAutofillApplicationResolver(deps) {
  return async(message, sender) => {
    let fail = reason => ({ reason: reason });
    if (sender.id !== deps.extensionId
      || !Number.isInteger(sender.tab?.id)
      || !Number.isInteger(sender.frameId)
      || !sender.documentId
      || !sender.url
      || "string" != typeof message?.url)
      return fail("invalid-sender");
    try {
      let frames = await deps.getFrames(sender.tab.id),
        framesById = new Map(frames.map(frame => [frame.frameId, frame]));
      if (framesById.size !== frames.length) return fail("ambiguous-frames");
      let senderFrame = framesById.get(sender.frameId);
      if (!senderFrame || senderFrame.documentId !== sender.documentId || senderFrame.url !== message.url) return fail("stale-document");
      let ancestry = [],
        visitedFrameIds = new Set,
        currentFrame = senderFrame;
      for (; currentFrame
        && !visitedFrameIds.has(currentFrame.frameId)
        && (ancestry.push(currentFrame),
          visitedFrameIds.add(currentFrame.frameId),
          0 !== currentFrame.frameId || -1 !== currentFrame.parentFrameId);)
        currentFrame = framesById.get(currentFrame.parentFrameId);
      let topFrame = ancestry[ancestry.length - 1];
      if (topFrame?.frameId !== 0 || -1 !== topFrame.parentFrameId) return fail("invalid-ancestry");
      let senderApplication = resolveApplicationIdentity(senderFrame.url),
        applicationIndex = ancestry.findIndex(frame => resolveApplicationIdentity(frame.url));
      if (applicationIndex < 0) return fail("no-application");
      let application = resolveApplicationIdentity(ancestry[applicationIndex].url);
      for (let ancestorFrame of ancestry.slice(applicationIndex + 1)) {
        let ancestorApplication = resolveApplicationIdentity(ancestorFrame.url);
        if (ancestorApplication
          && (ancestorApplication.origin !== application.origin || ancestorApplication.jobId !== application.jobId)) return fail("conflicting-application")
      }
      if (!senderApplication) {
        for (let descendantFrame of ancestry.slice(0, applicationIndex))
          if (!(0, _icimsSubmitRequest.isIcimsPacketDocumentUrl)(descendantFrame.url)
            || !(0, _icimsSubmitRequest.isIcimsPacketLeaf)(
              ancestry[applicationIndex].url,
              descendantFrame.url
            ))
            return fail("unbound-packet")
      }
      return { url: `${application.origin}/jobs/${application.jobId}/` }
    } catch {
      return fail("lookup-unavailable")
    }
  }
}
