import { icimsApplicationIdentity } from "../core/icims-auth";
import { getIcimsJobFrameIdentity, isIcimsPacketDocumentUrl, isIcimsPacketLeaf } from "../core/icims-submit-request";
function resolveApplicationIdentity(url) {
  const applicationIdentity = icimsApplicationIdentity(url);
  const jobFrameIdentity = getIcimsJobFrameIdentity(url);
  const jobId = applicationIdentity?.jobId ?? jobFrameIdentity?.job;
  return jobId && /^[1-9]\d*$/.test(jobId) ? {
    origin: applicationIdentity?.origin ?? jobFrameIdentity.origin,
    jobId
  } : null;
}
export function createIcimsAutofillApplicationResolver(deps) {
  return async (message, sender) => {
    const fail = reason => ({
      reason
    });
    if (sender.id !== deps.extensionId || !Number.isInteger(sender.tab?.id) || !Number.isInteger(sender.frameId) || !sender.documentId || !sender.url || typeof message?.url !== "string") return fail("invalid-sender");
    try {
      const frames = await deps.getFrames(sender.tab.id);
      const framesById = new Map(frames.map(frame => [frame.frameId, frame]));
      if (framesById.size !== frames.length) return fail("ambiguous-frames");
      const senderFrame: any = framesById.get(sender.frameId);
      if (!senderFrame || senderFrame.documentId !== sender.documentId || senderFrame.url !== message.url) return fail("stale-document");
      const ancestry = [];
      const visitedFrameIds = new Set();
      let currentFrame: any = senderFrame;
      while (currentFrame && !visitedFrameIds.has(currentFrame.frameId) && (ancestry.push(currentFrame), visitedFrameIds.add(currentFrame.frameId), currentFrame.frameId !== 0 || currentFrame.parentFrameId !== -1)) currentFrame = framesById.get(currentFrame.parentFrameId);
      const topFrame = ancestry[ancestry.length - 1];
      if (topFrame?.frameId !== 0 || topFrame.parentFrameId !== -1) return fail("invalid-ancestry");
      const senderApplication = resolveApplicationIdentity(senderFrame.url);
      const applicationIndex = ancestry.findIndex(frame => resolveApplicationIdentity(frame.url));
      if (applicationIndex < 0) return fail("no-application");
      const application = resolveApplicationIdentity(ancestry[applicationIndex].url);
      for (const ancestorFrame of ancestry.slice(applicationIndex + 1)) {
        const ancestorApplication = resolveApplicationIdentity(ancestorFrame.url);
        if (ancestorApplication && (ancestorApplication.origin !== application.origin || ancestorApplication.jobId !== application.jobId)) return fail("conflicting-application");
      }
      if (!senderApplication) {
        for (const descendantFrame of ancestry.slice(0, applicationIndex)) if (!isIcimsPacketDocumentUrl(descendantFrame.url) || !isIcimsPacketLeaf(ancestry[applicationIndex].url, descendantFrame.url)) return fail("unbound-packet");
      }
      return {
        url: `${application.origin}/jobs/${application.jobId}/`
      };
    } catch {
      return fail("lookup-unavailable");
    }
  };
}
