import { checkpoint, CancelledError, SkippedError } from "../../fill/methods/cancellation";
export function classifyKulaCompanyField(rule) {
  const input = rule.$input;
  return input?.tagName === "INPUT" && !!input.closest?.('[data-test-id="company"]') && /^profile\.experience\[\d+\]\.company$/.test(input.getAttribute("name") || input.id);
}
function pickFirstString(record, keys) {
  for (const key of keys) {
    const values = Array.isArray(record[key]) ? record[key] : [record[key]];
    for (const value of values) if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}
export function getKulaCompanyOriginal(answer) {
  const company = pickFirstString(answer, ["rawCompany", "Raw Company", "Company", "Company Name", "Employer"]);
  return company.length <= 250 ? company : "";
}
const normalizeCompanyName = text => text.normalize("NFKC").trim().replace(/\s+/g, " ");
const normalizeCompanyKey = text => normalizeCompanyName(text).toLowerCase();
export async function resolveKulaCompanyField(input, answer, searchClient) {
  let rounds = 0;
  let searchStarted = false;
  const fail = failureReason => {
    if (searchStarted) searchClient.clearSearch(input);
    return {
      success: false,
      failureReason,
      rounds
    };
  };
  const original = getKulaCompanyOriginal(answer);
  if (!original) return fail("missing-original-answer");
  try {
    checkpoint();
    searchStarted = true;
    const captureResult = await searchClient.captureCandidates(input, original);
    checkpoint();
    rounds = 1;
    if (captureResult.status === "failed") return fail("search-failed");
    const exactMatches = captureResult.candidates.filter(candidate => normalizeCompanyName(candidate.text) === normalizeCompanyName(original));
    const matches = exactMatches.length ? exactMatches : captureResult.candidates.filter(candidate => normalizeCompanyKey(candidate.text) === normalizeCompanyKey(original));
    if (matches.length !== 1) return fail(matches.length ? "ambiguous-company" : "no-exact-match");
    const selected = matches[0];
    if (!(await searchClient.commitCandidate(input, selected))) return fail("commit-failed");
    return {
      success: true,
      selected,
      rounds
    };
  } catch (error) {
    if (error instanceof CancelledError || error instanceof SkippedError) {
      if (searchStarted) searchClient.clearSearch(input);
      throw error;
    }
    return fail("client-search-failed");
  }
}
