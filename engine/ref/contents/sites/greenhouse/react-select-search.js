var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function getReactSelectMenuSearchState(params) {
  let{
    hasNoOptionsNotice: hasNoOptionsNotice,
    currentOptionsSnapshot: currentOptionsSnapshot,
    previousOptionsSnapshot: previousOptionsSnapshot
  } = params;
  return hasNoOptionsNotice
    ? "no-options"
    : currentOptionsSnapshot && (null == previousOptionsSnapshot || currentOptionsSnapshot !== previousOptionsSnapshot)
      ? "options-ready"
      : "pending"
}
function isReactSelectMenuSearchSettled(params) {
  let{
    hasLoadingNotice: hasLoadingNotice,
    hasNoOptionsNotice: hasNoOptionsNotice,
    currentOptionsSnapshot: currentOptionsSnapshot,
    previousOptionsSnapshot: previousOptionsSnapshot
  } = params;
  return "pending" !== getReactSelectMenuSearchState({
      hasNoOptionsNotice: hasNoOptionsNotice,
      currentOptionsSnapshot: currentOptionsSnapshot,
      previousOptionsSnapshot: previousOptionsSnapshot
    })
    || !hasLoadingNotice && currentOptionsSnapshot.length > 0
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getReactSelectMenuSearchState",
    () => getReactSelectMenuSearchState
  ),
  parcelHelpers.export(
    exports,
    "isReactSelectMenuSearchSettled",
    () => isReactSelectMenuSearchSettled
  )
