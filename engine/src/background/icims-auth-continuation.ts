import { icimsApplicationIdentity, getIcimsAuthPageMode } from "../core/icims-auth";
import { ICIMS_AUTH_TTL_MS } from "../constants/background";
export { ICIMS_AUTH_TTL_MS };
export function createIcimsAuthContinuationHandler(deps) {
  const pendingByTab = new Map();
  return async (message, sender) => {
    if (sender.id !== deps.extensionId || !Number.isInteger(sender.tab?.id) || !sender.url || !message) return {
      success: false,
      reason: "invalid-sender"
    };
    const tabId = sender.tab.id;
    const storageKey = `icims-auth-continuation:${tabId}`;
    const handle = async () => {
      const now = (deps.now ?? Date.now)();
      const senderUrl = new URL(sender.url);
      const senderIdentity = icimsApplicationIdentity(senderUrl.href);
      const authPageMode = sender.frameId === 0 && getIcimsAuthPageMode(senderUrl.href);
      if (message.action === "begin") {
        const destinationIdentity = icimsApplicationIdentity(message.destinationUrl || senderUrl.href);
        const jobDetailJobId = senderUrl.protocol === "https:" && !senderUrl.port && !senderUrl.username && !senderUrl.password && sender.frameId === 0 && senderUrl.pathname.match(/^\/(?:[^/]+\/)*jobs\/(\d+)\/?$/)?.[1];
        if (!destinationIdentity || !message.context || typeof message.context.fromAgent !== "boolean" || typeof message.context.disableUploadResume !== "boolean" || (senderIdentity ? senderIdentity.origin !== destinationIdentity.origin || senderIdentity.jobId !== destinationIdentity.jobId : jobDetailJobId !== destinationIdentity.jobId)) return {
          success: false,
          reason: "unrelated-source"
        };
        const sourceTailoritIds = senderUrl.searchParams.getAll("ti_id");
        return sourceTailoritIds.length > 1 || sourceTailoritIds.length && !/^[a-zA-Z0-9_-]{1,128}$/.test(sourceTailoritIds[0]) ? {
          success: false,
          reason: "invalid-tailorit-id"
        } : (await deps.storage.set(storageKey, {
          fromAgent: message.context.fromAgent,
          disableUploadResume: message.context.disableUploadResume,
          resumeInfo: message.context.resumeInfo,
          origin: destinationIdentity.origin,
          jobId: destinationIdentity.jobId,
          createdAt: now,
          authVisited: false,
          tailoritId: sourceTailoritIds[0]
        }), {
          success: true
        });
      }
      let pending = await deps.storage.get(storageKey);
      if (message.action === "arm-login") {
        if (!authPageMode || !message.context || typeof message.context.fromAgent !== "boolean" || typeof message.context.disableUploadResume !== "boolean") return {
          success: false,
          reason: "invalid-login-source"
        };
        if (!pending) {
          await deps.storage.set(storageKey, {
            fromAgent: message.context.fromAgent,
            disableUploadResume: message.context.disableUploadResume,
            origin: "",
            jobId: "",
            createdAt: now,
            authVisited: true,
            awaitingApplication: true
          });
          return {
            success: true
          };
        }
      }
      if (!pending) return {
        success: false,
        reason: "no-pending"
      };
      if (!Number.isFinite(pending.createdAt) || now < pending.createdAt || now - pending.createdAt >= ICIMS_AUTH_TTL_MS) {
        await deps.storage.remove(storageKey);
        return {
          success: false,
          reason: "expired"
        };
      }
      if (message.action === "arm-login") {
        await deps.storage.set(storageKey, {
          ...pending,
          authVisited: true
        });
        return {
          success: true
        };
      }
      if (pending.awaitingApplication && senderIdentity && (message.action === "restore" || message.action === "consume") && !["job", "login"].includes(senderIdentity.step)) {
        const tabIdentity = icimsApplicationIdentity(sender.tab?.url || "");
        if (sender.frameId !== 0 && (tabIdentity?.origin !== senderIdentity.origin || tabIdentity?.jobId !== senderIdentity.jobId)) return {
          success: false,
          reason: "unrelated-return-frame"
        };
        const returnTailoritIds = senderUrl.searchParams.getAll("ti_id");
        if (returnTailoritIds.length > 1 || returnTailoritIds.length && !/^[a-zA-Z0-9_-]{1,128}$/.test(returnTailoritIds[0])) return {
          success: false,
          reason: "invalid-tailorit-id"
        };
        pending = {
          ...pending,
          origin: senderIdentity.origin,
          jobId: senderIdentity.jobId,
          awaitingApplication: false,
          tailoritId: returnTailoritIds[0]
        };
        await deps.storage.set(storageKey, pending);
      }
      const isSameApplication = senderIdentity?.origin === pending.origin && senderIdentity?.jobId === pending.jobId;
      const tailoritIds = senderUrl.searchParams.getAll("ti_id");
      return isSameApplication && (tailoritIds.length > 1 || pending.tailoritId && tailoritIds.length && tailoritIds[0] !== pending.tailoritId) ? {
        success: false,
        reason: "conflicting-tailorit-id"
      } : message.action === "visit-auth" && authPageMode ? (await deps.storage.set(storageKey, {
        ...pending,
        authVisited: true
      }), {
        success: true
      }) : message.action === "cancel" && (authPageMode || isSameApplication) ? (await deps.storage.remove(storageKey), {
        success: true
      }) : isSameApplication && pending.authVisited && senderIdentity?.step !== "job" && senderIdentity?.step !== "login" ? message.action === "restore" ? {
        success: true,
        pending
      } : message.action !== "consume" ? {
        success: false,
        reason: "invalid-action"
      } : (await deps.storage.remove(storageKey), {
        success: true,
        pending
      }) : {
        success: false,
        reason: "not-returned-to-application"
      };
    };
    const task = (pendingByTab.get(tabId) ?? Promise.resolve()).catch(() => {}).then(handle).catch(() => ({
      success: false,
      reason: "storage-unavailable"
    }));
    pendingByTab.set(tabId, task);
    try {
      return await task;
    } finally {
      if (pendingByTab.get(tabId) === task) pendingByTab.delete(tabId);
    }
  };
}
