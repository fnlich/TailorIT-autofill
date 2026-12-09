import { isIcimsSameContinuationStep } from "../sites/icims/job-detail-continuation";
import { icimsApplicationIdentity } from "../core/icims-auth";
import { isIcimsPacketLeaf, isIcimsPacketDocumentUrl } from "../core/icims-submit-request";
export const icimsTabContinuationKey = tabId => `icims-tab-continue:${tabId}`;
function isIcimsTenantUrl(url) {
  try {
    const parsedUrl = new URL(url);
    return parsedUrl.protocol === "https:" && !parsedUrl.port && !parsedUrl.username && !parsedUrl.password && /^[a-z0-9-]+\.icims\.com$/.test(parsedUrl.hostname) && parsedUrl.hostname !== "login.icims.com";
  } catch {
    return false;
  }
}
export function createIcimsTabContinuationHandler(deps) {
  const pendingByTab = new Map();
  return async (message, sender) => {
    const invalidSender = senderIssue => ({
      success: false,
      reason: "invalid-sender",
      senderIssue
    });
    if (sender.id !== deps.extensionId) return invalidSender("extension");
    if (!Number.isInteger(sender.tab?.id)) return invalidSender("tab");
    let isSenderVerified = false;
    if (!sender.url || !isIcimsTenantUrl(sender.url)) {
      const isBlankUrl = !sender.url || ["about:blank", "chrome://newtab/", "chrome://new-tab-page/"].includes(sender.url);
      if (!isBlankUrl) return invalidSender("url");
      if (!sender.documentId || !Number.isInteger(sender.frameId) || !deps.getTabUrl || !deps.getFrames) return invalidSender("missing-document-proof");
      try {
        const liveTabUrl = await deps.getTabUrl(sender.tab.id);
        const frames = await deps.getFrames(sender.tab.id);
        const topFrames = frames.filter(frame => frame.frameId === 0 && frame.parentFrameId === -1);
        const senderFrames = frames.filter(frame => frame.frameId === sender.frameId);
        const liveTabIdentity = liveTabUrl && icimsApplicationIdentity(liveTabUrl);
        if (!liveTabIdentity || liveTabIdentity.step === "job" || topFrames.length !== 1 || topFrames[0].url !== liveTabUrl || senderFrames.length !== 1 || senderFrames[0].documentId !== sender.documentId || !isIcimsTenantUrl(senderFrames[0].url)) return invalidSender("live-document");
        const liveFrameIdentity = icimsApplicationIdentity(senderFrames[0].url);
        if (liveFrameIdentity ? liveFrameIdentity.origin !== liveTabIdentity.origin || liveFrameIdentity.jobId !== liveTabIdentity.jobId : !isIcimsPacketLeaf(liveTabUrl, senderFrames[0].url)) return invalidSender("live-application");
        const framesById = new Map(frames.map(frame => [frame.frameId, frame]));
        const visitedFrameIds = new Set();
        let currentFrame = senderFrames[0];
        while (currentFrame.frameId !== 0 && !visitedFrameIds.has(currentFrame.frameId)) {
          visitedFrameIds.add(currentFrame.frameId);
          const parentFrame = framesById.get(currentFrame.parentFrameId);
          if (!parentFrame) return invalidSender("frame-ancestry");
          currentFrame = parentFrame;
        }
        if (currentFrame.frameId !== 0) return invalidSender("frame-ancestry");
        sender = {
          ...sender,
          url: senderFrames[0].url,
          tab: {
            ...sender.tab,
            url: liveTabUrl
          }
        };
        isSenderVerified = true;
      } catch {
        return invalidSender("document-lookup");
      }
    }
    const tabId = sender.tab.id;
    const storageKey = icimsTabContinuationKey(tabId);
    const handle = async () => {
      const now = (deps.now ?? Date.now)();
      if (message.action === "cancel") {
        await deps.storage.remove(storageKey);
        return {
          success: true
        };
      }
      const tabIdentity = icimsApplicationIdentity(sender.tab?.url || "");
      const senderIdentity = icimsApplicationIdentity(sender.url);
      if (!tabIdentity || tabIdentity.step === "job" || senderIdentity && senderIdentity.jobId !== tabIdentity.jobId) return {
        success: false,
        reason: "unrelated-application"
      };
      const senderUrl = new URL(sender.url);
      if (/\/(?:review|submit|complete|completed|confirmation|finish|success|thank-you)\/?$/i.test(senderUrl.pathname)) {
        await deps.storage.remove(storageKey);
        return {
          success: false,
          reason: "final-step"
        };
      }
      if (message.action === "arm") {
        if (!message.context || typeof message.context.fromAgent !== "boolean" || typeof message.context.disableUploadResume !== "boolean" || !message.signature) return {
          success: false,
          reason: "invalid-context"
        };
        const existingIntent = await deps.storage.get(storageKey);
        if (existingIntent && existingIntent.documentId === sender.documentId && existingIntent.sourceUrl === sender.url && existingIntent.signature === message.signature && now - existingIntent.createdAt < 600000) return {
          success: true,
          token: existingIntent.token
        };
        const intent = {
          context: message.context,
          jobId: tabIdentity.jobId,
          sourceUrl: sender.url,
          documentId: sender.documentId,
          signature: message.signature,
          createdAt: now,
          token: crypto.randomUUID()
        };
        await deps.storage.set(storageKey, intent);
        return {
          success: true,
          token: intent.token
        };
      }
      const storedIntent = await deps.storage.get(storageKey);
      if (!storedIntent) return {
        success: false,
        reason: "no-intent"
      };
      if (now - storedIntent.createdAt < 0 || now - storedIntent.createdAt >= 600000 || storedIntent.jobId !== tabIdentity.jobId) {
        await deps.storage.remove(storageKey);
        return {
          success: false,
          reason: "expired-or-other-job"
        };
      }
      const sourceUrl = new URL(storedIntent.sourceUrl);
      const isPacketTransition = sourceUrl.origin === senderUrl.origin && isIcimsPacketDocumentUrl(sourceUrl.href) && isIcimsPacketDocumentUrl(senderUrl.href);
      return sourceUrl.origin === senderUrl.origin && (isPacketTransition ? !message.signature || function (storedSignature, currentSignature) {
        if (storedSignature === currentSignature) return true;
        const normalizeSignature = signature => {
          try {
            const parsed = JSON.parse(signature || "null");
            if (!Array.isArray(parsed?.[1])) return null;
            const fieldKeys = parsed[1].flatMap(section => Array.isArray(section?.[1]) ? section[1].flatMap(field => !Array.isArray(field) || field.length < 4 || /^(hidden|submit|button)$/i.test(String(field[3])) ? [] : [JSON.stringify(field.map(part => typeof part === "string" ? part.replace(/^icims_\d+_/, "icims_ROW_") : part))]) : []);
            return fieldKeys.length ? JSON.stringify([parsed[0], [...new Set(fieldKeys)].sort()]) : null;
          } catch {
            return null;
          }
        };
        const normalizedStored = normalizeSignature(storedSignature);
        const normalizedCurrent = normalizeSignature(currentSignature);
        return normalizedStored !== null && normalizedStored === normalizedCurrent;
      }(storedIntent.signature, message.signature) : sourceUrl.pathname === senderUrl.pathname && (!message.signature || isIcimsSameContinuationStep(storedIntent.signature ?? undefined, message.signature))) ? {
        success: false,
        reason: "unchanged-step"
      } : message.action === "peek" ? {
        success: true,
        token: storedIntent.token
      } : message.action === "consume" && message.token === storedIntent.token && message.signature ? (await deps.storage.remove(storageKey), {
        success: true,
        context: storedIntent.context
      }) : {
        success: false,
        reason: "stale-claim"
      };
    };
    const task = (pendingByTab.get(tabId) ?? Promise.resolve()).catch(() => {}).then(handle).catch(() => ({
      success: false,
      reason: "storage-unavailable"
    }));
    pendingByTab.set(tabId, task);
    try {
      const result = await task;
      return isSenderVerified ? {
        ...result,
        senderVerified: true
      } : result;
    } finally {
      if (pendingByTab.get(tabId) === task) pendingByTab.delete(tabId);
    }
  };
}
