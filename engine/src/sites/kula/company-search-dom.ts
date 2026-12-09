import { sendToBackground } from "../../platform/messaging";
import { cancellableDelay, checkpoint } from "../../fill/methods/cancellation";
function isCompanyInput(input) {
  return input.isConnected && /^profile\.experience\[\d+\]\.company$/.test(input.name) && !!input.closest('[data-test-id="company"]');
}
function setInputValue(input, value) {
  const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  if (!valueSetter) throw Error("Missing input setter");
  valueSetter.call(input, value);
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
}
async function requestCompanyDom(input, query, selected?) {
  return sendToBackground({
    name: "kulaCompanyDom",
    body: {
      action: selected ? "click" : "snapshot",
      inputName: input.name,
      query,
      ...(selected ? {
        selected
      } : {})
    }
  });
}
const pendingQueries = new WeakMap();
export function clearKulaCompanySearch(input) {
  pendingQueries.delete(input);
  if (isCompanyInput(input)) {
    setInputValue(input, "");
    input.blur();
  }
}
export async function captureKulaCompanyCandidates(input, query) {
  if (!isCompanyInput(input) || !query.trim()) return {
    status: "failed",
    candidates: []
  };
  pendingQueries.set(input, query);
  input.focus();
  setInputValue(input, query);
  await cancellableDelay(600);
  let previousCandidates = "";
  let stableCount = 0;
  for (let attempt = 0; attempt < 25 && (checkpoint(), isCompanyInput(input) && input.value === query); attempt++) {
    const snapshot = await requestCompanyDom(input, query);
    checkpoint();
    if (snapshot.status === "failed") break;
    const serializedCandidates = JSON.stringify(snapshot.candidates);
    if (snapshot.status === "ready" && snapshot.menuOpen) {
      stableCount = serializedCandidates === previousCandidates ? stableCount + 1 : 0;
      previousCandidates = serializedCandidates;
      if (snapshot.candidates.length && stableCount >= 2) return {
        status: "ready",
        candidates: snapshot.candidates.slice(0, 25)
      };
      if (attempt === 24 && !snapshot.candidates.length) return {
        status: "no-results",
        candidates: []
      };
    } else {
      stableCount = 0;
      previousCandidates = "";
    }
    await cancellableDelay(200);
  }
  return {
    status: "failed",
    candidates: []
  };
}
export async function commitKulaCompanyCandidate(input, candidate) {
  const query = pendingQueries.get(input);
  if (!isCompanyInput(input) || query === undefined || input.value !== query) return false;
  checkpoint();
  const clickResult = await requestCompanyDom(input, query, candidate);
  if (clickResult.status !== "ready" || !clickResult.menuOpen) return false;
  for (let attempt = 0; attempt < 10; attempt++) {
    await cancellableDelay(100);
    checkpoint();
    const snapshot = await requestCompanyDom(input, candidate.text);
    if (snapshot.status === "failed") break;
    if (!snapshot.menuOpen && snapshot.committedId === candidate.value && snapshot.inputValue === candidate.text) {
      input.blur();
      await cancellableDelay(150);
      checkpoint();
      const finalSnapshot = await requestCompanyDom(input, candidate.text);
      pendingQueries.delete(input);
      return finalSnapshot.status === "ready" && !finalSnapshot.menuOpen && !finalSnapshot.invalid && finalSnapshot.committedId === candidate.value && finalSnapshot.inputValue === candidate.text;
    }
  }
  return false;
}
