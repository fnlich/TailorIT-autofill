var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "classifyKulaCompanyField", () => classifyKulaCompanyField),
  parcelHelpers.export(exports, "getKulaCompanyOriginal", () => getKulaCompanyOriginal),
  parcelHelpers.export(exports, "resolveKulaCompanyField", () => resolveKulaCompanyField);
var _cancellation = require("~contents/methods/cancellation");
function classifyKulaCompanyField(rule) {
  let input = rule.$input;
  return input?.tagName === "INPUT"
    && !!input.closest?.('[data-test-id="company"]')
    && /^profile\.experience\[\d+\]\.company$/.test(input.getAttribute("name") || input.id)
}
function pickFirstString(record, keys) {
  for (let key of keys) {
    let values = Array.isArray(record[key]) ? record[key] : [record[key]];
    for (let value of values) if ("string" == typeof value && value.trim()) return value.trim()
  }
  return ""
}
function getKulaCompanyOriginal(answer) {
  let company = pickFirstString(answer, ["rawCompany", "Raw Company", "Company", "Company Name", "Employer"]);
  return company.length <= 250 ? company : ""
}
let normalizeCompanyName = text => text.normalize("NFKC").trim().replace(/\s+/g, " "),
  normalizeCompanyKey = text => normalizeCompanyName(text).toLowerCase();
async function resolveKulaCompanyField(input, answer, searchClient) {
  let rounds = 0,
    searchStarted = false,
    fail = failureReason => (searchStarted && searchClient.clearSearch(input),
      { success: false, failureReason: failureReason, rounds: rounds }),
    original = getKulaCompanyOriginal(answer);
  if (!original) return fail("missing-original-answer");
  try {
    (0, _cancellation.checkpoint)(), searchStarted = true;
    let captureResult = await searchClient.captureCandidates(input, original);
    if ((0, _cancellation.checkpoint)(),
      rounds = 1,
      "failed" === captureResult.status) return fail("search-failed");
    let exactMatches = captureResult.candidates.filter(candidate => normalizeCompanyName(candidate.text) === normalizeCompanyName(original)),
      matches = exactMatches.length
        ? exactMatches
        : captureResult.candidates.filter(candidate => normalizeCompanyKey(candidate.text) === normalizeCompanyKey(original));
    if (1 !== matches.length) return fail(matches.length ? "ambiguous-company" : "no-exact-match");
    let selected = matches[0];
    if (!await searchClient.commitCandidate(input, selected)) return fail("commit-failed");
    return { success: true, selected: selected, rounds: rounds }
  } catch (error) {
    if (error instanceof _cancellation.CancelledError || error instanceof _cancellation.SkippedError) throw searchStarted && searchClient.clearSearch(input), error;
    return fail("client-search-failed")
  }
}
