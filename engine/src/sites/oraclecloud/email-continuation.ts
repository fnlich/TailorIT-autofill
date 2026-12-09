const continuationOwners = new WeakMap();
export function registerOracleEmailContinuationOwner(owner, handler) {
  continuationOwners.set(owner, handler);
  return () => {
    if (continuationOwners.get(owner) === handler) continuationOwners.delete(owner);
  };
}
export function requestOracleEmailContinuation(owner, request) {
  return continuationOwners.get(owner)?.(request) === true;
}
export function createOracleEmailContinuationCoordinator() {
  const activeContinuations = new Map();
  return {
    releaseAll: () => {
      for (const controller of activeContinuations.values()) controller.abort();
      activeContinuations.clear();
    },
    request(key, startContinuation) {
      if (activeContinuations.has(key)) return true;
      const controller = new AbortController();
      activeContinuations.set(key, controller);
      const release = () => {
        controller.abort();
        if (activeContinuations.get(key) === controller) activeContinuations.delete(key);
      };
      try {
        const isStarted = startContinuation(release, controller.signal) === true;
        if (!isStarted) release();
        return isStarted;
      } catch (error) {
        release();
        throw error;
      }
    }
  };
}
