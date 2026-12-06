let jobscoreResumeFlowHandler;
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function parseJobscoreFlowUrl(rawUrl) {
  try {
    let url = new URL(rawUrl),
      jobIds = url.searchParams.getAll("job_id");
    if ("https://careers.jobscore.com" !== url.origin
      || url.username
      || url.password
      || 1 !== jobIds.length
      || !/^[A-Za-z0-9_-]{22}$/.test(jobIds[0]))
      return null;
    let kind = "/apply_flow/standard_applications/apply" === url.pathname
      ? "application"
      : "/apply_flow/resume_import/new" === url.pathname
        && 1 === url.searchParams.getAll("from").length
        && "unregistered_apply" === url.searchParams.get("from")
        ? "upload"
        : null;
    return kind ? { url: url, jobId: jobIds[0], kind: kind } : null
  } catch {
    return null
  }
}
function createJobscoreResumeFlowHandler(deps) {
  let queue = Promise.resolve(),
    getStorageKey = tabId => `jobscore-resume-flow:${tabId}`;
  return (request, sender) => {
    let handleRequest = async() => {
        let senderTabId = sender.tab?.id,
          senderFlow = parseJobscoreFlowUrl(sender.url);
        if (sender.id !== deps.extensionId
          || 0 !== sender.frameId
          || !Number.isInteger(senderTabId)
          || senderTabId < 0
          || !senderFlow
          || !request)
          return { ok: false, reason: "invalid_sender" };
        let now = (deps.now ?? Date.now)(),
          clearIntent = async staleIntent => {
            await deps.storage.remove(getStorageKey(staleIntent.sourceTabId)),
              await deps.storage.remove(getStorageKey(staleIntent.childTabId))
          },
          intent = await deps.storage.get(getStorageKey(senderTabId));
        if (intent
          && (!Number.isFinite(intent.createdAt) || intent.createdAt > now || now - intent.createdAt >= 3e5)
          && (await clearIntent(intent), intent = undefined),
          "open" === request.action) {
          let uploadFlow = parseJobscoreFlowUrl(request.url);
          if ("application" !== senderFlow.kind || uploadFlow?.kind !== "upload" || uploadFlow.jobId !== senderFlow.jobId)
            return { ok: false, reason: "different_application" };
          if (intent)
            return {
              ok: true,
              role: "source",
              pending: !intent.completedUrl,
              completed: !!intent.completedUrl,
              intent: intent
            };
          uploadFlow.url.searchParams.delete("ti_id");
          let jrIdParam = senderFlow.url.searchParams.get("ti_id");
          jrIdParam && uploadFlow.url.searchParams.set("ti_id", jrIdParam);
          let childTabId = await deps.createTab(uploadFlow.url.href, senderTabId);
          return intent = {
            sourceTabId: senderTabId,
            childTabId: childTabId,
            jobId: senderFlow.jobId,
            sourceUrl: senderFlow.url.href,
            childUrl: uploadFlow.url.href,
            createdAt: now,
            resumeInfo: request.resumeInfo,
            jrId: request.jrId,
            claims: []
          },
            await deps.storage.set(getStorageKey(senderTabId), intent),
            await deps.storage.set(getStorageKey(childTabId), intent),
            { ok: true, role: "source", pending: true, intent: intent }
        }
        if (!intent) return { ok: false, reason: "no_pending" };
        let role = senderTabId === intent.sourceTabId ? "source" : senderTabId === intent.childTabId ? "child" : null;
        if (!role || senderFlow.jobId !== intent.jobId || "source" === role && "application" !== senderFlow.kind)
          return { ok: false, reason: "different_application" };
        if ("cancel" === request.action)
          return "source" !== role ? { ok: false, reason: "invalid_role" } : (await clearIntent(intent), { ok: true });
        if ("status" === request.action)
          return {
            ok: true,
            role: role,
            pending: !intent.completedUrl,
            completed: !!intent.completedUrl,
            applicationUrl: intent.completedUrl,
            resumeInfo: intent.resumeInfo,
            jrId: intent.jrId,
            intent: intent
          };
        if ("child" !== role || intent.completedUrl) return { ok: false, reason: "invalid_role" };
        if ("claim" === request.action) {
          let stage = request.stage;
          if (!stage
            || !["upload", "continue", "application"].includes(stage)
            || ("application" === stage ? "application" !== senderFlow.kind : "upload" !== senderFlow.kind))
            return { ok: false, reason: "invalid_stage" };
          if (intent.claims.includes(stage)) return { ok: false, reason: "already_claimed" };
          intent = { ...intent, claims: [...intent.claims, stage] }
        } else {
          if ("finish" !== request.action) return { ok: false, reason: "invalid_action" };
          if ("application" !== senderFlow.kind) return { ok: false, reason: "invalid_destination" };
          let completedUrl = new URL(senderFlow.url.href),
            sourceUrl = new URL(intent.sourceUrl);
          completedUrl.searchParams.delete("ti_id");
          let sourceJrIdParam = sourceUrl.searchParams.get("ti_id");
          sourceJrIdParam && completedUrl.searchParams.set("ti_id", sourceJrIdParam),
            intent = { ...intent, completedUrl: completedUrl.href }
        }
        return await deps.storage.set(getStorageKey(intent.sourceTabId), intent),
          await deps.storage.set(getStorageKey(intent.childTabId), intent),
          {
            ok: true,
            role: role,
            completed: !!intent.completedUrl,
            applicationUrl: intent.completedUrl,
            resumeInfo: intent.resumeInfo,
            jrId: intent.jrId,
            intent: intent
          }
      },
      pendingResult = queue.catch(() => {}).then(handleRequest).catch(() => ({ ok: false, reason: "storage_or_tab_error" }));
    return queue = pendingResult, pendingResult
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "createJobscoreResumeFlowHandler",
    () => createJobscoreResumeFlowHandler
  );
let _default = async(req, res) => {
  jobscoreResumeFlowHandler ??= createJobscoreResumeFlowHandler({
    extensionId: chrome.runtime.id,
    createTab: async(url, openerTabId) => {
      let tab = await chrome.tabs.create({ url: url, active: true, openerTabId: openerTabId });
      if ("number" != typeof tab.id) throw Error("missing_tab");
      return tab.id
    },
    storage: {
      get: async key => (await chrome.storage.session.get(key))[key],
      set: async(key, value) => {
        await chrome.storage.session.set({ [key]: value })
      },
      remove: async key => {
        await chrome.storage.session.remove(key)
      }
    }
  }),
    res.send(await jobscoreResumeFlowHandler(req.body, req.sender))
};
exports.default = _default
