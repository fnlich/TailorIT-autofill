var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function createJobScoreSubmissionAttributionCache(options) {
  let retryTimer;
  let now = options.now ?? Date.now,
    setTimer = options.setTimer ?? ((callback, delayMs) => setTimeout(callback, delayMs)),
    clearTimer = options.clearTimer ?? (timer => clearTimeout(timer)),
    initialUrl = options.getUrl(),
    startedAt = now(),
    cachedJobId = null,
    isDisposed = false,
    dispose = () => {
      isDisposed = true,
        cachedJobId = null,
        undefined !== retryTimer && clearTimer(retryTimer),
        retryTimer = undefined
    },
    isActive = () => !isDisposed && (options.getUrl() === initialUrl || (dispose(), false)),
    isWithinWindow = () => now() >= startedAt && now() - startedAt < 1e4,
    resolveJobId = async() => {
      if (retryTimer = undefined, isActive() && isWithinWindow()) {
        cachedJobId = null;
        try {
          let result = await options.resolve(initialUrl);
          if (!isActive() || !isWithinWindow()) return;
          if (result.success && result.jobId && result.jobId.trim() === result.jobId) {
            cachedJobId = result.jobId;
            return
          }
        } catch {
          cachedJobId = null
        }
        isActive() && isWithinWindow() && (retryTimer = setTimer(() => {
          resolveJobId()
        }, 250))
      }
    };
  return resolveJobId(),
    {
      getJobId: url => isActive() && url === initialUrl ? cachedJobId : null,
      dispose: dispose
    }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "createJobScoreSubmissionAttributionCache",
    () => createJobScoreSubmissionAttributionCache
  )
