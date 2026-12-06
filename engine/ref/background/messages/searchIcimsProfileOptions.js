var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
async function runIcimsProfileOptionsSearchInMainWorld(request) {
  let fail = reason => ({ status: "failure", reason: reason }),
    normalizeText = text => "string" == typeof text ? text.replace(/\s+/g, " ").trim() : "",
    selectId = normalizeText(request?.selectId),
    searchInput = normalizeText(request?.searchInput);
  if (!selectId || selectId.length > 256 || !searchInput || searchInput.length > 256) return fail("invalid-request");
  let pageLocation = globalThis.location,
    hostname = pageLocation?.hostname?.toLowerCase() ?? "";
  if (pageLocation?.protocol !== "https:" || "icims.com" !== hostname && !hostname.endsWith(".icims.com"))
    return fail("invalid-context");
  let selectElement = globalThis.document?.getElementById(selectId),
    profileFieldId = selectId.endsWith("CandProfileFields.School")
      ? "CandProfileFields.School"
      : selectId.endsWith("CandProfileFields.Major") ? "CandProfileFields.Major" : "",
    dropdownHash = normalizeText(selectElement?.getAttribute("hash"));
  if (!selectElement
    || !selectElement.isConnected
    || !profileFieldId
    || !dropdownHash
    || dropdownHash.length > 256
    || "1" !== selectElement.getAttribute("icimsdropdown-enabled")
    || "1" !== selectElement.getAttribute("icimsdropdown-search")
    || "1" !== selectElement.getAttribute("icimsdropdown-ajax"))
    return fail("invalid-control");
  let searchUrl = new URL("/jobs/profileoptions", pageLocation.origin);
  for (let[paramName, paramValue]of [
    ["in_iframe", "1"],
    ["q", searchInput],
    ["page", "0"],
    ["size", "25"],
    ["parentValue", ""],
    ["id", profileFieldId],
    ["hash", dropdownHash]
  ])
    searchUrl.searchParams.append(paramName, paramValue);
  let abortController = new AbortController,
    timeoutId = setTimeout(() => abortController.abort(), 3e3);
  try {
    let payload;
    let response = await fetch(searchUrl.toString(), {
        method: "GET",
        credentials: "same-origin",
        redirect: "error",
        cache: "no-store",
        signal: abortController.signal
      }),
      responseUrl = new URL(response.url);
    if (!response.ok
      || 200 !== response.status
      || response.redirected
      || responseUrl.origin !== pageLocation.origin
      || "/jobs/profileoptions" !== responseUrl.pathname)
      return fail("request-failed");
    try {
      payload = await response.json()
    } catch {
      return fail("invalid-response")
    }
    if (!payload || "object" != typeof payload || Array.isArray(payload)) return fail("invalid-response");
    let total = payload.total, options = payload.options;
    if ("number" != typeof total
      || !Number.isFinite(total)
      || !Number.isInteger(total)
      || total < 0
      || !Array.isArray(options)
      || options.length > 25
      || 0 === total && options.length > 0
      || total > 0 && 0 === options.length)
      return fail("invalid-response");
    let candidates = [], seenCandidateKeys = new Set;
    for (let option of options) {
      if (!option || "object" != typeof option || Array.isArray(option)) return fail("invalid-response");
      let optionValue = normalizeText(option.value),
        optionText = normalizeText(option.text);
      if (!optionValue || optionValue.length > 256 || !optionText || optionText.length > 512) return fail("invalid-response");
      let candidateKey = JSON.stringify([optionValue, optionText]);
      seenCandidateKeys.has(candidateKey)
        || (seenCandidateKeys.add(candidateKey),
          candidates.push({ value: optionValue, text: optionText }))
    }
    return candidates.length ? { status: "ready", candidates: candidates } : { status: "no-results", candidates: [] }
  } catch {
    return fail("request-failed")
  } finally {
    clearTimeout(timeoutId)
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "runIcimsProfileOptionsSearchInMainWorld",
    () => runIcimsProfileOptionsSearchInMainWorld
  );
let _default = async(req, res) => {
  let tabId = req.sender?.tab?.id,
    frameId = req.sender?.frameId ?? 0,
    body = req.body;
  if ("number" != typeof tabId || !body || "string" != typeof body.selectId || "string" != typeof body.searchInput) {
    res.send({ status: "failure", reason: "invalid-request" });
    return
  }
  try {
    let injectionResults = await chrome.scripting.executeScript({
        target: { tabId: tabId, frameIds: [frameId] },
        func: runIcimsProfileOptionsSearchInMainWorld,
        args: [body],
        world: "MAIN"
      }),
      searchResult = injectionResults[0]?.result;
    res.send(searchResult ?? { status: "failure", reason: "request-failed" })
  } catch {
    console.warn("[IcimsProfileOptions] MAIN-world search failed"),
      res.send({ status: "failure", reason: "request-failed" })
  }
};
exports.default = _default
