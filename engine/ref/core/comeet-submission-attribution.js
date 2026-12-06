var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "resolveComeetSubmissionParent",
    () => resolveComeetSubmissionParent
  ),
  parcelHelpers.export(
    exports,
    "matchesComeetSubmissionParent",
    () => matchesComeetSubmissionParent
  ),
  parcelHelpers.export(exports, "matchesComeetFrameUrl", () => matchesComeetFrameUrl);
let COMEET_HOSTS = new Set(["comeet.com", "www.comeet.com", "comeet.co", "www.comeet.co"]),
  getSingleParam = (url, paramName) => {
    let values = url.searchParams.getAll(paramName);
    return 1 === values.length && values[0] && values[0].trim() === values[0] ? values[0] : null
  },
  isComeetUrl = url => "https:" === url.protocol && COMEET_HOSTS.has(url.hostname) && !url.port && !url.username && !url.password;
function resolveComeetSubmissionParent(frameUrl) {
  try {
    let url = new URL(frameUrl);
    if (!isComeetUrl(url) || "true" !== getSingleParam(url, "embedded")) return null;
    let applyPathMatch = url.pathname.match(/^\/jobs\/([^/]+)\/([^/]+)\/apply\/?$/);
    if (!applyPathMatch) return null;
    let embeddedPageUrl = getSingleParam(url, "pageUrl");
    if (!embeddedPageUrl || embeddedPageUrl.length > 8192) return null;
    embeddedPageUrl.startsWith("https://") || (embeddedPageUrl = decodeURIComponent(embeddedPageUrl));
    let parentUrl = new URL(embeddedPageUrl),
      parentPathMatch = parentUrl.pathname.match(/^\/jobs\/[^/]+\/([^/]+)\/[^/]+\/([^/]+)\/?$/),
      jobId = getSingleParam(parentUrl, "ti_id");
    if (!isComeetUrl(parentUrl)
      || !jobId
      || !parentPathMatch
      || applyPathMatch[1] !== parentPathMatch[1]
      || applyPathMatch[2] !== parentPathMatch[2]) return null;
    for (let[paramName, expectedValue]of [["company-uid", applyPathMatch[1]], ["position-uid", applyPathMatch[2]], ["ti_id", jobId]])
      if (url.searchParams.has(paramName) && getSingleParam(url, paramName) !== expectedValue) return null;
    return { jobId: jobId, parentUrl: parentUrl.href }
  } catch {
    return null
  }
}
function matchesComeetSubmissionParent(frameUrl, pageUrl, jobId) {
  let parent = resolveComeetSubmissionParent(frameUrl);
  if (!parent || parent.jobId !== jobId) return false;
  try {
    let parentUrl = new URL(parent.parentUrl),
      parsedPageUrl = new URL(pageUrl);
    return isComeetUrl(parsedPageUrl)
      && parsedPageUrl.origin === parentUrl.origin
      && parsedPageUrl.pathname === parentUrl.pathname
      && getSingleParam(parsedPageUrl, "ti_id") === jobId
  } catch {
    return false
  }
}
function matchesComeetFrameUrl(leftUrl, rightUrl) {
  try {
    let left = new URL(leftUrl), right = new URL(rightUrl);
    if (!isComeetUrl(left) || !isComeetUrl(right)) return false;
    return left.search = left.searchParams.toString(),
      right.search = right.searchParams.toString(),
      left.href === right.href
  } catch {
    return false
  }
}
