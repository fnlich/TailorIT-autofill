export function createJobScoreSubmissionAttributionCache(options) {
  let retryTimer;
  const now = options.now ?? Date.now;
  const setTimer = options.setTimer ?? ((callback, delayMs) => setTimeout(callback, delayMs));
  const clearTimer = options.clearTimer ?? (timer => clearTimeout(timer));
  const initialUrl = options.getUrl();
  const startedAt = now();
  let cachedJobId = null;
  let isDisposed = false;
  const dispose = () => {
    isDisposed = true;
    cachedJobId = null;
    if (retryTimer !== undefined) clearTimer(retryTimer);
    retryTimer = undefined;
  };
  const isActive = () => !isDisposed && (options.getUrl() === initialUrl || (dispose(), false));
  const isWithinWindow = () => now() >= startedAt && now() - startedAt < 10000;
  const resolveJobId = async () => {
    retryTimer = undefined;
    if (isActive() && isWithinWindow()) {
      cachedJobId = null;
      try {
        const result = await options.resolve(initialUrl);
        if (!isActive() || !isWithinWindow()) return;
        if (result.success && result.jobId && result.jobId.trim() === result.jobId) {
          cachedJobId = result.jobId;
          return;
        }
      } catch {
        cachedJobId = null;
      }
      if (isActive() && isWithinWindow()) retryTimer = setTimer(() => {
        resolveJobId();
      }, 250);
    }
  };
  resolveJobId();
  return {
    getJobId: url => isActive() && url === initialUrl ? cachedJobId : null,
    dispose
  };
}
