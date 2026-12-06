var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "registerOracleEmailContinuationOwner",
    () => registerOracleEmailContinuationOwner
  ),
  parcelHelpers.export(
    exports,
    "requestOracleEmailContinuation",
    () => requestOracleEmailContinuation
  ),
  parcelHelpers.export(
    exports,
    "createOracleEmailContinuationCoordinator",
    () => createOracleEmailContinuationCoordinator
  );
let continuationOwners = new WeakMap;
function registerOracleEmailContinuationOwner(owner, handler) {
  return continuationOwners.set(owner, handler),
    () => {
      continuationOwners.get(owner) === handler && continuationOwners.delete(owner)
    }
}
function requestOracleEmailContinuation(owner, request) {
  return continuationOwners.get(owner)?.(request) === true
}
function createOracleEmailContinuationCoordinator() {
  let activeContinuations = new Map;
  return {
    releaseAll: () => {
      for (let controller of activeContinuations.values()) controller.abort();
      activeContinuations.clear()
    },
    request(key, startContinuation) {
      if (activeContinuations.has(key)) return true;
      let controller = new AbortController;
      activeContinuations.set(key, controller);
      let release = () => {
        controller.abort(),
          activeContinuations.get(key) === controller && activeContinuations.delete(key)
      };
      try {
        let isStarted = true === startContinuation(release, controller.signal);
        return isStarted || release(), isStarted
      } catch (error) {
        throw release(), error
      }
    }
  }
}
