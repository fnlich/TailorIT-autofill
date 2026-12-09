import { COMEET_HOSTS } from "../constants/core";
const getSingleParam = (url, paramName) => {
  const values = url.searchParams.getAll(paramName);
  return values.length === 1 && values[0] && values[0].trim() === values[0] ? values[0] : null;
};
const isComeetUrl = url => url.protocol === "https:" && COMEET_HOSTS.has(url.hostname) && !url.port && !url.username && !url.password;
export function resolveComeetSubmissionParent(frameUrl) {
  try {
    const url = new URL(frameUrl);
    if (!isComeetUrl(url) || getSingleParam(url, "embedded") !== "true") return null;
    const applyPathMatch = url.pathname.match(/^\/jobs\/([^/]+)\/([^/]+)\/apply\/?$/);
    if (!applyPathMatch) return null;
    let embeddedPageUrl = getSingleParam(url, "pageUrl");
    if (!embeddedPageUrl || embeddedPageUrl.length > 8192) return null;
    if (!embeddedPageUrl.startsWith("https://")) embeddedPageUrl = decodeURIComponent(embeddedPageUrl);
    const parentUrl = new URL(embeddedPageUrl);
    const parentPathMatch = parentUrl.pathname.match(/^\/jobs\/[^/]+\/([^/]+)\/[^/]+\/([^/]+)\/?$/);
    const jobId = getSingleParam(parentUrl, "ti_id");
    if (!isComeetUrl(parentUrl) || !jobId || !parentPathMatch || applyPathMatch[1] !== parentPathMatch[1] || applyPathMatch[2] !== parentPathMatch[2]) return null;
    for (const [paramName, expectedValue] of [["company-uid", applyPathMatch[1]], ["position-uid", applyPathMatch[2]], ["ti_id", jobId]]) if (url.searchParams.has(paramName) && getSingleParam(url, paramName) !== expectedValue) return null;
    return {
      jobId,
      parentUrl: parentUrl.href
    };
  } catch {
    return null;
  }
}
export function matchesComeetSubmissionParent(frameUrl, pageUrl, jobId) {
  const parent = resolveComeetSubmissionParent(frameUrl);
  if (!parent || parent.jobId !== jobId) return false;
  try {
    const parentUrl = new URL(parent.parentUrl);
    const parsedPageUrl = new URL(pageUrl);
    return isComeetUrl(parsedPageUrl) && parsedPageUrl.origin === parentUrl.origin && parsedPageUrl.pathname === parentUrl.pathname && getSingleParam(parsedPageUrl, "ti_id") === jobId;
  } catch {
    return false;
  }
}
export function matchesComeetFrameUrl(leftUrl, rightUrl) {
  try {
    const left = new URL(leftUrl);
    const right = new URL(rightUrl);
    if (!isComeetUrl(left) || !isComeetUrl(right)) return false;
    left.search = left.searchParams.toString();
    right.search = right.searchParams.toString();
    return left.href === right.href;
  } catch {
    return false;
  }
}
