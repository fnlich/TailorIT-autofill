var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "createAtsEntryHandoffHandler",
    () => createAtsEntryHandoffHandler
  );
var _atsEntryHandoff = require("../core/ats-entry-handoff");
function createAtsEntryHandoffHandler(deps) {
  let queues = new Map;
  return async(message, sender) => {
    if (sender.id !== deps.extensionId
      || !Number.isInteger(sender.tab?.id)
      || 0 !== sender.frameId
      || !sender.url
      || !message
      || !["bytedance", "tiktok"].includes(message.site))
      return { success: false, reason: "invalid_sender" };
    let storageKey = `ats-entry-handoff:${sender.tab.id}`,
      runAction = async() => {
        let now = (deps.now ?? Date.now)();
        if ("begin" === message.action) {
          if (!message.sourceUrl || !message.destinationUrl) return { success: false, reason: "missing_url" };
          let senderUrl = new URL(sender.url),
            sourceUrl = new URL(message.sourceUrl);
          if (senderUrl.href !== sourceUrl.href) {
            let jobIdParams = sourceUrl.searchParams.getAll("ti_id"),
              sourceUrlWithoutJobId = new URL(sourceUrl.href);
            if (sourceUrlWithoutJobId.search = sourceUrl.search
              .slice(1)
              .split("&")
              .filter(queryPart => !new URLSearchParams(queryPart).has("ti_id"))
              .join("&"),
              senderUrl.searchParams.has("ti_id")
                || 1 !== jobIdParams.length
                || !jobIdParams[0]
                || jobIdParams[0].trim() !== jobIdParams[0]
                || sourceUrlWithoutJobId.href !== senderUrl.href
                || await deps.getTopLevelUrl?.(sender.tab.id) !== sourceUrl.href)
              return { success: false, reason: "source_changed" }
          }
          let destinationUrl = (0, _atsEntryHandoff.resolveAtsEntryDestination)(
            message.site,
            sourceUrl.href,
            message.destinationUrl
          );
          if (!destinationUrl) return { success: false, reason: "different_application" };
          let pending = {
            site: message.site,
            sourceUrl: sourceUrl.href,
            destinationUrl: destinationUrl,
            createdAt: now
          };
          return await deps.storage.set(storageKey, pending),
            { success: true, pending: pending }
        }
        let storedPending = await deps.storage.get(storageKey);
        if (!storedPending || storedPending.site !== message.site) return { success: false, reason: "no_pending" };
        if (!Number.isFinite(storedPending.createdAt)
          || storedPending.createdAt > now
          || now - storedPending.createdAt >= _atsEntryHandoff.ATS_ENTRY_TTL_MS)
          return await deps.storage.remove(storageKey),
            { success: false, reason: "expired" };
        let isAtDestination = (0, _atsEntryHandoff.matchesAtsEntryDestination)(storedPending, sender.url);
        return "cancel" === message.action
          ? isAtDestination || sender.url === storedPending.sourceUrl
            ? (await deps.storage.remove(storageKey), { success: true })
            : { success: false, reason: "different_application" }
          : isAtDestination
            ? "restore" === message.action
              ? { success: true, pending: storedPending }
              : "consume" !== message.action
                ? { success: false, reason: "invalid_action" }
                : (await deps.storage.remove(storageKey),
                  { success: true, pending: storedPending })
            : { success: false, reason: "different_application" }
      },
      resultPromise = (queues.get(storageKey) ?? Promise.resolve())
        .catch(() => {})
        .then(runAction)
        .catch(() => ({ success: false, reason: "storage_or_url_error" }));
    queues.set(storageKey, resultPromise);
    try {
      return await resultPromise
    } finally {
      queues.get(storageKey) === resultPromise && queues.delete(storageKey)
    }
  }
}
