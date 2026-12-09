export async function runIcimsProfileOptionsSearchInMainWorld(request) {
  const fail = reason => ({
    status: "failure",
    reason
  });
  const normalizeText = text => typeof text === "string" ? text.replace(/\s+/g, " ").trim() : "";
  const selectId = normalizeText(request?.selectId);
  const searchInput = normalizeText(request?.searchInput);
  if (!selectId || selectId.length > 256 || !searchInput || searchInput.length > 256) return fail("invalid-request");
  const pageLocation = globalThis.location;
  const hostname = pageLocation?.hostname?.toLowerCase() ?? "";
  if (pageLocation?.protocol !== "https:" || hostname !== "icims.com" && !hostname.endsWith(".icims.com")) return fail("invalid-context");
  const selectElement = globalThis.document?.getElementById(selectId);
  const profileFieldId = selectId.endsWith("CandProfileFields.School") ? "CandProfileFields.School" : selectId.endsWith("CandProfileFields.Major") ? "CandProfileFields.Major" : "";
  const dropdownHash = normalizeText(selectElement?.getAttribute("hash"));
  if (!selectElement || !selectElement.isConnected || !profileFieldId || !dropdownHash || dropdownHash.length > 256 || selectElement.getAttribute("icimsdropdown-enabled") !== "1" || selectElement.getAttribute("icimsdropdown-search") !== "1" || selectElement.getAttribute("icimsdropdown-ajax") !== "1") return fail("invalid-control");
  const searchUrl = new URL("/jobs/profileoptions", pageLocation.origin);
  for (const [paramName, paramValue] of [["in_iframe", "1"], ["q", searchInput], ["page", "0"], ["size", "25"], ["parentValue", ""], ["id", profileFieldId], ["hash", dropdownHash]]) searchUrl.searchParams.append(paramName, paramValue);
  const abortController = new AbortController();
  const timeoutId = setTimeout(() => abortController.abort(), 3000);
  try {
    let payload;
    const response = await fetch(searchUrl.toString(), {
      method: "GET",
      credentials: "same-origin",
      redirect: "error",
      cache: "no-store",
      signal: abortController.signal
    });
    const responseUrl = new URL(response.url);
    if (!response.ok || response.status !== 200 || response.redirected || responseUrl.origin !== pageLocation.origin || responseUrl.pathname !== "/jobs/profileoptions") return fail("request-failed");
    try {
      payload = await response.json();
    } catch {
      return fail("invalid-response");
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) return fail("invalid-response");
    const total = payload.total;
    const options = payload.options;
    if (typeof total !== "number" || !Number.isFinite(total) || !Number.isInteger(total) || total < 0 || !Array.isArray(options) || options.length > 25 || total === 0 && options.length > 0 || total > 0 && options.length === 0) return fail("invalid-response");
    const candidates = [];
    const seenCandidateKeys = new Set();
    for (const option of options) {
      if (!option || typeof option !== "object" || Array.isArray(option)) return fail("invalid-response");
      const optionValue = normalizeText(option.value);
      const optionText = normalizeText(option.text);
      if (!optionValue || optionValue.length > 256 || !optionText || optionText.length > 512) return fail("invalid-response");
      const candidateKey = JSON.stringify([optionValue, optionText]);
      if (!seenCandidateKeys.has(candidateKey)) {
        seenCandidateKeys.add(candidateKey);
        candidates.push({
          value: optionValue,
          text: optionText
        });
      }
    }
    return candidates.length ? {
      status: "ready",
      candidates
    } : {
      status: "no-results",
      candidates: []
    };
  } catch {
    return fail("request-failed");
  } finally {
    clearTimeout(timeoutId);
  }
}
const _default = async (req, res) => {
  const tabId = req.sender?.tab?.id;
  const frameId = req.sender?.frameId ?? 0;
  const body = req.body;
  if (typeof tabId !== "number" || !body || typeof body.selectId !== "string" || typeof body.searchInput !== "string") {
    res.send({
      status: "failure",
      reason: "invalid-request"
    });
    return;
  }
  try {
    const injectionResults = await chrome.scripting.executeScript({
      target: {
        tabId,
        frameIds: [frameId]
      },
      func: runIcimsProfileOptionsSearchInMainWorld,
      args: [body],
      world: "MAIN"
    });
    const searchResult = injectionResults[0]?.result;
    res.send(searchResult ?? {
      status: "failure",
      reason: "request-failed"
    });
  } catch {
    console.warn("[IcimsProfileOptions] MAIN-world search failed");
    res.send({
      status: "failure",
      reason: "request-failed"
    });
  }
};
export default _default;
