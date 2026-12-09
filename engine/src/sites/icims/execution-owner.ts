export function createIcimsExecutionOwner(createCancelledError = () => Object.assign(Error("Autofill cancelled"), {
  name: "CancelledError"
})) {
  let latestRun;
  let activeRun;
  let lastAutomaticRun;
  let runCounter = 0;
  const createAdmission = (run, reason) => ({
    completion: run.promise,
    isCurrent: () => latestRun === run,
    reason
  });
  return {
    run(scope, isAutomatic, task) {
      if (activeRun?.scope === scope) {
        if (isAutomatic) activeRun.automatic = true;
        return activeRun.promise;
      }
      const previousRun = activeRun;
      const run: Record<string, any> = {
        id: ++runCounter,
        scope,
        automatic: isAutomatic,
        promise: undefined
      };
      run.promise = (previousRun ? previousRun.promise.catch(() => {}) : Promise.resolve()).then(() => {
        if (run.cancelled) throw createCancelledError();
        return task();
      }).finally(() => {
        if (run.finishedAt === undefined) run.finishedAt = Date.now();
        if (run.automatic && (!lastAutomaticRun || lastAutomaticRun.id <= run.id)) lastAutomaticRun = run;
        if (activeRun === run) activeRun = undefined;
      });
      latestRun = activeRun = run;
      return run.promise;
    },
    getAdmission(scope, request) {
      if (activeRun?.scope === scope) return createAdmission(activeRun, "active-run");
      if (!lastAutomaticRun || lastAutomaticRun.scope !== scope || lastAutomaticRun.finishedAt === undefined) return;
      const isValidRequest = request && ["manual", "pagination", "agent"].includes(request.source) && Number.isFinite(request.requestedAt) && request.requestedAt >= 0 && typeof request.requestId === "string" && request.requestId.length > 0 && request.requestId.length <= 200;
      if (!isValidRequest || request.source !== "pagination" && request.requestedAt > lastAutomaticRun.finishedAt) return;
      const continuationRun = latestRun?.scope === scope ? latestRun : lastAutomaticRun;
      return createAdmission(continuationRun, "completed-continuation");
    },
    cancel() {
      if (activeRun) {
        activeRun.cancelled = true;
        activeRun.finishedAt = Date.now();
        if (activeRun.automatic) lastAutomaticRun = activeRun;
        activeRun = undefined;
      }
    },
    snapshot: () => ({
      active: activeRun !== undefined,
      activeRunId: activeRun?.id ?? null,
      latestRunId: latestRun?.id ?? null,
      automaticFinished: lastAutomaticRun?.finishedAt !== undefined
    })
  };
}
