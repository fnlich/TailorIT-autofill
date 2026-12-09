import { resolveAtsEntryDestination, ATS_ENTRY_TTL_MS, matchesAtsEntryDestination } from "../core/ats-entry-handoff";
export function createAtsEntryHandoffHandler(deps) {
  const queues = new Map();
  return async (message, sender) => {
    if (sender.id !== deps.extensionId || !Number.isInteger(sender.tab?.id) || sender.frameId !== 0 || !sender.url || !message || !["bytedance", "tiktok"].includes(message.site)) return {
      success: false,
      reason: "invalid_sender"
    };
    const storageKey = `ats-entry-handoff:${sender.tab.id}`;
    const runAction = async () => {
      const now = (deps.now ?? Date.now)();
      if (message.action === "begin") {
        if (!message.sourceUrl || !message.destinationUrl) return {
          success: false,
          reason: "missing_url"
        };
        const senderUrl = new URL(sender.url);
        const sourceUrl = new URL(message.sourceUrl);
        if (senderUrl.href !== sourceUrl.href) {
          const jobIdParams = sourceUrl.searchParams.getAll("ti_id");
          const sourceUrlWithoutJobId = new URL(sourceUrl.href);
          sourceUrlWithoutJobId.search = sourceUrl.search.slice(1).split("&").filter(queryPart => !new URLSearchParams(queryPart).has("ti_id")).join("&");
          if (senderUrl.searchParams.has("ti_id") || jobIdParams.length !== 1 || !jobIdParams[0] || jobIdParams[0].trim() !== jobIdParams[0] || sourceUrlWithoutJobId.href !== senderUrl.href || (await deps.getTopLevelUrl?.(sender.tab.id)) !== sourceUrl.href) return {
            success: false,
            reason: "source_changed"
          };
        }
        const destinationUrl = resolveAtsEntryDestination(message.site, sourceUrl.href, message.destinationUrl);
        if (!destinationUrl) return {
          success: false,
          reason: "different_application"
        };
        const pending = {
          site: message.site,
          sourceUrl: sourceUrl.href,
          destinationUrl,
          createdAt: now
        };
        await deps.storage.set(storageKey, pending);
        return {
          success: true,
          pending
        };
      }
      const storedPending = await deps.storage.get(storageKey);
      if (!storedPending || storedPending.site !== message.site) return {
        success: false,
        reason: "no_pending"
      };
      if (!Number.isFinite(storedPending.createdAt) || storedPending.createdAt > now || now - storedPending.createdAt >= ATS_ENTRY_TTL_MS) {
        await deps.storage.remove(storageKey);
        return {
          success: false,
          reason: "expired"
        };
      }
      const isAtDestination = matchesAtsEntryDestination(storedPending, sender.url);
      return message.action === "cancel" ? isAtDestination || sender.url === storedPending.sourceUrl ? (await deps.storage.remove(storageKey), {
        success: true
      }) : {
        success: false,
        reason: "different_application"
      } : isAtDestination ? message.action === "restore" ? {
        success: true,
        pending: storedPending
      } : message.action !== "consume" ? {
        success: false,
        reason: "invalid_action"
      } : (await deps.storage.remove(storageKey), {
        success: true,
        pending: storedPending
      }) : {
        success: false,
        reason: "different_application"
      };
    };
    const resultPromise = (queues.get(storageKey) ?? Promise.resolve()).catch(() => {}).then(runAction).catch(() => ({
      success: false,
      reason: "storage_or_url_error"
    }));
    queues.set(storageKey, resultPromise);
    try {
      return await resultPromise;
    } finally {
      if (queues.get(storageKey) === resultPromise) queues.delete(storageKey);
    }
  };
}
