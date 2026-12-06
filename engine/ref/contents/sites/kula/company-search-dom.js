var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "clearKulaCompanySearch", () => clearKulaCompanySearch),
  parcelHelpers.export(
    exports,
    "captureKulaCompanyCandidates",
    () => captureKulaCompanyCandidates
  ),
  parcelHelpers.export(exports, "commitKulaCompanyCandidate", () => commitKulaCompanyCandidate);
var _messaging = require("@plasmohq/messaging"),
  _cancellation = require("~contents/methods/cancellation");
function isCompanyInput(input) {
  return input.isConnected
    && /^profile\.experience\[\d+\]\.company$/.test(input.name)
    && !!input.closest('[data-test-id="company"]')
}
function setInputValue(input, value) {
  let valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  if (!valueSetter) throw Error("Missing input setter");
  valueSetter.call(input, value),
    input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true }))
}
async function requestCompanyDom(input, query, selected) {
  return (0, _messaging.sendToBackground)({
    name: "kulaCompanyDom",
    body: {
      action: selected ? "click" : "snapshot",
      inputName: input.name,
      query: query,
      ...selected ? { selected: selected } : {}
    }
  })
}
let pendingQueries = new WeakMap;
function clearKulaCompanySearch(input) {
  pendingQueries.delete(input),
    isCompanyInput(input) && (setInputValue(input, ""), input.blur())
}
async function captureKulaCompanyCandidates(input, query) {
  if (!isCompanyInput(input) || !query.trim()) return { status: "failed", candidates: [] };
  pendingQueries.set(input, query),
    input.focus(),
    setInputValue(input, query),
    await (0, _cancellation.cancellableDelay)(600);
  let previousCandidates = "", stableCount = 0;
  for (let attempt = 0; attempt < 25 && ((0, _cancellation.checkpoint)(),
    isCompanyInput(input) && input.value === query); attempt++) {
    let snapshot = await requestCompanyDom(input, query);
    if ((0, _cancellation.checkpoint)(), "failed" === snapshot.status) break;
    let serializedCandidates = JSON.stringify(snapshot.candidates);
    if ("ready" === snapshot.status && snapshot.menuOpen) {
      if (stableCount = serializedCandidates === previousCandidates ? stableCount + 1 : 0,
        previousCandidates = serializedCandidates,
        snapshot.candidates.length && stableCount >= 2)
        return { status: "ready", candidates: snapshot.candidates.slice(0, 25) };
      if (24 === attempt && !snapshot.candidates.length) return { status: "no-results", candidates: [] }
    } else stableCount = 0, previousCandidates = "";
    await (0, _cancellation.cancellableDelay)(200)
  }
  return { status: "failed", candidates: [] }
}
async function commitKulaCompanyCandidate(input, candidate) {
  let query = pendingQueries.get(input);
  if (!isCompanyInput(input) || undefined === query || input.value !== query) return false;
  (0, _cancellation.checkpoint)();
  let clickResult = await requestCompanyDom(input, query, candidate);
  if ("ready" !== clickResult.status || !clickResult.menuOpen) return false;
  for (let attempt = 0; attempt < 10; attempt++) {
    await (0, _cancellation.cancellableDelay)(100),
      (0, _cancellation.checkpoint)();
    let snapshot = await requestCompanyDom(input, candidate.text);
    if ("failed" === snapshot.status) break;
    if (!snapshot.menuOpen && snapshot.committedId === candidate.value && snapshot.inputValue === candidate.text) {
      input.blur(),
        await (0, _cancellation.cancellableDelay)(150),
        (0, _cancellation.checkpoint)();
      let finalSnapshot = await requestCompanyDom(input, candidate.text);
      return pendingQueries.delete(input),
        "ready" === finalSnapshot.status
          && !finalSnapshot.menuOpen
          && !finalSnapshot.invalid
          && finalSnapshot.committedId === candidate.value
          && finalSnapshot.inputValue === candidate.text
    }
  }
  return false
}
