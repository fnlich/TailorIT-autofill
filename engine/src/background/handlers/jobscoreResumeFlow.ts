let jobscoreResumeFlowHandler;
function parseJobscoreFlowUrl(rawUrl) {
  try {
    const url = new URL(rawUrl);
    const jobIds = url.searchParams.getAll("job_id");
    if (url.origin !== "https://careers.jobscore.com" || url.username || url.password || jobIds.length !== 1 || !/^[A-Za-z0-9_-]{22}$/.test(jobIds[0])) return null;
    const kind = url.pathname === "/apply_flow/standard_applications/apply" ? "application" : url.pathname === "/apply_flow/resume_import/new" && url.searchParams.getAll("from").length === 1 && url.searchParams.get("from") === "unregistered_apply" ? "upload" : null;
    return kind ? {
      url,
      jobId: jobIds[0],
      kind
    } : null;
  } catch {
    return null;
  }
}
export function createJobscoreResumeFlowHandler(deps) {
  let queue: any = Promise.resolve();
  const getStorageKey = tabId => `jobscore-resume-flow:${tabId}`;
  return (request, sender) => {
    const handleRequest = async () => {
      const senderTabId = sender.tab?.id;
      const senderFlow = parseJobscoreFlowUrl(sender.url);
      if (sender.id !== deps.extensionId || sender.frameId !== 0 || !Number.isInteger(senderTabId) || senderTabId < 0 || !senderFlow || !request) return {
        ok: false,
        reason: "invalid_sender"
      };
      const now = (deps.now ?? Date.now)();
      const clearIntent = async staleIntent => {
        await deps.storage.remove(getStorageKey(staleIntent.sourceTabId));
        await deps.storage.remove(getStorageKey(staleIntent.childTabId));
      };
      let intent = await deps.storage.get(getStorageKey(senderTabId));
      if (intent && (!Number.isFinite(intent.createdAt) || intent.createdAt > now || now - intent.createdAt >= 300000)) {
        await clearIntent(intent);
        intent = undefined;
      }
      if (request.action === "open") {
        const uploadFlow = parseJobscoreFlowUrl(request.url);
        if (senderFlow.kind !== "application" || uploadFlow?.kind !== "upload" || uploadFlow.jobId !== senderFlow.jobId) return {
          ok: false,
          reason: "different_application"
        };
        if (intent) return {
          ok: true,
          role: "source",
          pending: !intent.completedUrl,
          completed: !!intent.completedUrl,
          intent
        };
        uploadFlow.url.searchParams.delete("ti_id");
        const jrIdParam = senderFlow.url.searchParams.get("ti_id");
        if (jrIdParam) uploadFlow.url.searchParams.set("ti_id", jrIdParam);
        const childTabId = await deps.createTab(uploadFlow.url.href, senderTabId, sender.tab?.windowId);
        intent = {
          sourceTabId: senderTabId,
          childTabId,
          jobId: senderFlow.jobId,
          sourceUrl: senderFlow.url.href,
          childUrl: uploadFlow.url.href,
          createdAt: now,
          resumeInfo: request.resumeInfo,
          jrId: request.jrId,
          claims: []
        };
        await deps.storage.set(getStorageKey(senderTabId), intent);
        await deps.storage.set(getStorageKey(childTabId), intent);
        return {
          ok: true,
          role: "source",
          pending: true,
          intent
        };
      }
      if (!intent) return {
        ok: false,
        reason: "no_pending"
      };
      const role = senderTabId === intent.sourceTabId ? "source" : senderTabId === intent.childTabId ? "child" : null;
      if (!role || senderFlow.jobId !== intent.jobId || role === "source" && senderFlow.kind !== "application") return {
        ok: false,
        reason: "different_application"
      };
      // 2026-12-10 (the audit's S4-02): the import's tab closes with its flow (the reference left it open, where its
      // helper app went on with the application).
      if (request.action === "cancel") return role !== "source" ? {
        ok: false,
        reason: "invalid_role"
      } : (await clearIntent(intent), await deps.closeTab?.(intent.childTabId), {
        ok: true
      });
      if (request.action === "status") return {
        ok: true,
        role,
        pending: !intent.completedUrl,
        completed: !!intent.completedUrl,
        applicationUrl: intent.completedUrl,
        resumeInfo: intent.resumeInfo,
        jrId: intent.jrId,
        intent
      };
      if (role !== "child" || intent.completedUrl) return {
        ok: false,
        reason: "invalid_role"
      };
      if (request.action === "claim") {
        const stage = request.stage;
        if (!stage || !["upload", "continue", "application"].includes(stage) || (stage === "application" ? senderFlow.kind !== "application" : senderFlow.kind !== "upload")) return {
          ok: false,
          reason: "invalid_stage"
        };
        if (intent.claims.includes(stage)) return {
          ok: false,
          reason: "already_claimed"
        };
        intent = {
          ...intent,
          claims: [...intent.claims, stage]
        };
      } else {
        if (request.action !== "finish") return {
          ok: false,
          reason: "invalid_action"
        };
        if (senderFlow.kind !== "application") return {
          ok: false,
          reason: "invalid_destination"
        };
        const completedUrl = new URL(senderFlow.url.href);
        const sourceUrl = new URL(intent.sourceUrl);
        completedUrl.searchParams.delete("ti_id");
        const sourceJrIdParam = sourceUrl.searchParams.get("ti_id");
        if (sourceJrIdParam) completedUrl.searchParams.set("ti_id", sourceJrIdParam);
        intent = {
          ...intent,
          completedUrl: completedUrl.href
        };
      }
      await deps.storage.set(getStorageKey(intent.sourceTabId), intent);
      await deps.storage.set(getStorageKey(intent.childTabId), intent);
      return {
        ok: true,
        role,
        completed: !!intent.completedUrl,
        applicationUrl: intent.completedUrl,
        resumeInfo: intent.resumeInfo,
        jrId: intent.jrId,
        intent
      };
    };
    const pendingResult = queue.catch(() => {}).then(handleRequest).catch(() => ({
      ok: false,
      reason: "storage_or_tab_error"
    }));
    queue = pendingResult;
    return pendingResult;
  };
}
const _default = async (req, res) => {
  jobscoreResumeFlowHandler ??= createJobscoreResumeFlowHandler({
    extensionId: chrome.runtime.id,
    // 2026-12-10 (the audit's S4-02; the owner's D2, no tab brought forward): in the background, in the window of the
    // tab that opened it (the reference: in front, in the window last focused).
    createTab: async (url, openerTabId, windowId) => {
      const openerWindowId = typeof windowId === "number" ? windowId : (await chrome.tabs.get(openerTabId).catch(() => null))?.windowId;
      const tab = await chrome.tabs.create({
        url,
        active: false,
        openerTabId,
        ...(typeof openerWindowId === "number" ? {
          windowId: openerWindowId
        } : {})
      });
      if (typeof tab.id !== "number") throw Error("missing_tab");
      return tab.id;
    },
    closeTab: async tabId => {
      if (Number.isInteger(tabId)) await chrome.tabs.remove(tabId).catch(() => undefined);
    },
    storage: {
      get: async key => (await chrome.storage.session.get(key))[key],
      set: async (key, value) => {
        await chrome.storage.session.set({
          [key]: value
        });
      },
      remove: async key => {
        await chrome.storage.session.remove(key);
      }
    }
  });
  res.send(await jobscoreResumeFlowHandler(req.body, req.sender));
};
export default _default;
