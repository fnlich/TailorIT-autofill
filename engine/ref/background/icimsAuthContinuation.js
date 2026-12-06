var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "ICIMS_AUTH_TTL_MS", () => ICIMS_AUTH_TTL_MS),
  parcelHelpers.export(
    exports,
    "createIcimsAuthContinuationHandler",
    () => createIcimsAuthContinuationHandler
  );
var _icimsAuth = require("../core/icims-auth");
let ICIMS_AUTH_TTL_MS = 6e5;
function createIcimsAuthContinuationHandler(deps) {
  let pendingByTab = new Map;
  return async(message, sender) => {
    if (sender.id !== deps.extensionId || !Number.isInteger(sender.tab?.id) || !sender.url || !message)
      return { success: false, reason: "invalid-sender" };
    let tabId = sender.tab.id,
      storageKey = `icims-auth-continuation:${tabId}`,
      handle = async() => {
        let now = (deps.now ?? Date.now)(),
          senderUrl = new URL(sender.url),
          senderIdentity = (0, _icimsAuth.icimsApplicationIdentity)(senderUrl.href),
          authPageMode = 0 === sender.frameId && (0, _icimsAuth.getIcimsAuthPageMode)(senderUrl.href);
        if ("begin" === message.action) {
          let destinationIdentity = (0, _icimsAuth.icimsApplicationIdentity)(message.destinationUrl || senderUrl.href),
            jobDetailJobId = "https:" === senderUrl.protocol
              && !senderUrl.port
              && !senderUrl.username
              && !senderUrl.password
              && 0 === sender.frameId
              && senderUrl.pathname.match(/^\/(?:[^/]+\/)*jobs\/(\d+)\/?$/)?.[1];
          if (!destinationIdentity
            || !message.context
            || "boolean" != typeof message.context.fromAgent
            || "boolean" != typeof message.context.disableUploadResume
            || (senderIdentity
              ? senderIdentity.origin !== destinationIdentity.origin || senderIdentity.jobId !== destinationIdentity.jobId
              : jobDetailJobId !== destinationIdentity.jobId))
            return { success: false, reason: "unrelated-source" };
          let sourceTailoritIds = senderUrl.searchParams.getAll("ti_id");
          return sourceTailoritIds.length > 1 || sourceTailoritIds.length && !/^[a-zA-Z0-9_-]{1,128}$/.test(sourceTailoritIds[0])
            ? { success: false, reason: "invalid-tailorit-id" }
            : (await deps.storage.set(storageKey, {
              fromAgent: message.context.fromAgent,
              disableUploadResume: message.context.disableUploadResume,
              resumeInfo: message.context.resumeInfo,
              origin: destinationIdentity.origin,
              jobId: destinationIdentity.jobId,
              createdAt: now,
              authVisited: false,
              tailoritId: sourceTailoritIds[0]
            }),
              { success: true })
        }
        let pending = await deps.storage.get(storageKey);
        if ("arm-login" === message.action) {
          if (!authPageMode
            || !message.context
            || "boolean" != typeof message.context.fromAgent
            || "boolean" != typeof message.context.disableUploadResume)
            return { success: false, reason: "invalid-login-source" };
          if (!pending)
            return await deps.storage.set(storageKey, {
              fromAgent: message.context.fromAgent,
              disableUploadResume: message.context.disableUploadResume,
              origin: "",
              jobId: "",
              createdAt: now,
              authVisited: true,
              awaitingApplication: true
            }),
              { success: true }
        }
        if (!pending) return { success: false, reason: "no-pending" };
        if (!Number.isFinite(pending.createdAt) || now < pending.createdAt || now - pending.createdAt >= ICIMS_AUTH_TTL_MS)
          return await deps.storage.remove(storageKey),
            { success: false, reason: "expired" };
        if ("arm-login" === message.action)
          return await deps.storage.set(storageKey, { ...pending, authVisited: true }),
            { success: true };
        if (pending.awaitingApplication
          && senderIdentity
          && ("restore" === message.action || "consume" === message.action)
          && !["job", "login"].includes(senderIdentity.step)) {
          let tabIdentity = (0, _icimsAuth.icimsApplicationIdentity)(sender.tab?.url || "");
          if (0 !== sender.frameId && (tabIdentity?.origin !== senderIdentity.origin || tabIdentity?.jobId !== senderIdentity.jobId))
            return { success: false, reason: "unrelated-return-frame" };
          let returnTailoritIds = senderUrl.searchParams.getAll("ti_id");
          if (returnTailoritIds.length > 1 || returnTailoritIds.length && !/^[a-zA-Z0-9_-]{1,128}$/.test(returnTailoritIds[0]))
            return { success: false, reason: "invalid-tailorit-id" };
          pending = {
            ...pending,
            origin: senderIdentity.origin,
            jobId: senderIdentity.jobId,
            awaitingApplication: false,
            tailoritId: returnTailoritIds[0]
          },
            await deps.storage.set(storageKey, pending)
        }
        let isSameApplication = senderIdentity?.origin === pending.origin && senderIdentity?.jobId === pending.jobId,
          tailoritIds = senderUrl.searchParams.getAll("ti_id");
        return isSameApplication
          && (tailoritIds.length > 1 || pending.tailoritId && tailoritIds.length && tailoritIds[0] !== pending.tailoritId)
          ? { success: false, reason: "conflicting-tailorit-id" }
          : "visit-auth" === message.action && authPageMode
            ? (await deps.storage.set(storageKey, { ...pending, authVisited: true }),
              { success: true })
            : "cancel" === message.action && (authPageMode || isSameApplication)
              ? (await deps.storage.remove(storageKey), { success: true })
              : isSameApplication && pending.authVisited && senderIdentity?.step !== "job" && senderIdentity?.step !== "login"
                ? "restore" === message.action
                  ? { success: true, pending: pending }
                  : "consume" !== message.action
                    ? { success: false, reason: "invalid-action" }
                    : (await deps.storage.remove(storageKey),
                      { success: true, pending: pending })
                : { success: false, reason: "not-returned-to-application" }
      },
      task = (pendingByTab.get(tabId) ?? Promise.resolve())
        .catch(() => {})
        .then(handle)
        .catch(() => ({ success: false, reason: "storage-unavailable" }));
    pendingByTab.set(tabId, task);
    try {
      return await task
    } finally {
      pendingByTab.get(tabId) === task && pendingByTab.delete(tabId)
    }
  }
}
