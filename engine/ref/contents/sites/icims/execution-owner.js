var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function createIcimsExecutionOwner(createCancelledError = () => Object.assign(Error("Autofill cancelled"), { name: "CancelledError" })) {
  let latestRun,
    activeRun,
    lastAutomaticRun,
    runCounter = 0,
    createAdmission = (run, reason) => ({ completion: run.promise, isCurrent: () => latestRun === run, reason: reason });
  return {
    run(scope, isAutomatic, task) {
      if (activeRun?.scope === scope) return isAutomatic && (activeRun.automatic = true), activeRun.promise;
      let previousRun = activeRun,
        run = { id: ++runCounter, scope: scope, automatic: isAutomatic, promise: undefined };
      return run.promise = (previousRun ? previousRun.promise.catch(() => {}) : Promise.resolve()).then(() => {
          if (run.cancelled) throw createCancelledError();
          return task()
        })
        .finally(() => {
          undefined === run.finishedAt && (run.finishedAt = Date.now()),
            run.automatic && (!lastAutomaticRun || lastAutomaticRun.id <= run.id) && (lastAutomaticRun = run),
            activeRun === run && (activeRun = undefined)
        }),
        latestRun = activeRun = run,
        run.promise
    },
    getAdmission(scope, request) {
      if (activeRun?.scope === scope) return createAdmission(activeRun, "active-run");
      if (!lastAutomaticRun || lastAutomaticRun.scope !== scope || undefined === lastAutomaticRun.finishedAt) return;
      let isValidRequest = request
        && ["manual", "pagination", "agent"].includes(request.source)
        && Number.isFinite(request.requestedAt)
        && request.requestedAt >= 0
        && "string" == typeof request.requestId
        && request.requestId.length > 0
        && request.requestId.length <= 200;
      if (!isValidRequest || "pagination" !== request.source && request.requestedAt > lastAutomaticRun.finishedAt) return;
      let continuationRun = latestRun?.scope === scope ? latestRun : lastAutomaticRun;
      return createAdmission(continuationRun, "completed-continuation")
    },
    cancel() {
      activeRun
        && (activeRun.cancelled = true,
          activeRun.finishedAt = Date.now(),
          activeRun.automatic && (lastAutomaticRun = activeRun),
          activeRun = undefined)
    },
    snapshot: () => ({
      active: undefined !== activeRun,
      activeRunId: activeRun?.id ?? null,
      latestRunId: latestRun?.id ?? null,
      automaticFinished: lastAutomaticRun?.finishedAt !== undefined
    })
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "createIcimsExecutionOwner", () => createIcimsExecutionOwner)
