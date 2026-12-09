export function getReactSelectMenuSearchState(params) {
  const {
    hasNoOptionsNotice,
    currentOptionsSnapshot,
    previousOptionsSnapshot
  } = params;
  return hasNoOptionsNotice ? "no-options" : currentOptionsSnapshot && (previousOptionsSnapshot == null || currentOptionsSnapshot !== previousOptionsSnapshot) ? "options-ready" : "pending";
}
export function isReactSelectMenuSearchSettled(params) {
  const {
    hasLoadingNotice,
    hasNoOptionsNotice,
    currentOptionsSnapshot,
    previousOptionsSnapshot
  } = params;
  return getReactSelectMenuSearchState({
    hasNoOptionsNotice,
    currentOptionsSnapshot,
    previousOptionsSnapshot
  }) !== "pending" || !hasLoadingNotice && currentOptionsSnapshot.length > 0;
}
