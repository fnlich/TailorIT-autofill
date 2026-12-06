var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "resolveGoHireSubmissionParent",
    () => resolveGoHireSubmissionParent
  ),
  parcelHelpers.export(
    exports,
    "matchesGoHireSubmissionParent",
    () => matchesGoHireSubmissionParent
  ),
  parcelHelpers.export(exports, "matchesGoHireFrameUrl", () => matchesGoHireFrameUrl);
let getSingleSearchParam = (url, paramName) => {
    let values = url.searchParams.getAll(paramName);
    return 1 === values.length && values[0] && values[0].trim() === values[0] ? values[0] : null
  },
  isExactHttpsHost = (url, hostname) => "https:" === url.protocol && url.hostname === hostname && !url.port && !url.username && !url.password;
function resolveGoHireSubmissionParent(frameUrl, parentUrl) {
  try {
    let parsedFrameUrl = new URL(frameUrl),
      parsedParentUrl = new URL(parentUrl);
    if (!isExactHttpsHost(parsedFrameUrl, "app.gohire.io") || !isExactHttpsHost(parsedParentUrl, "jobs.gohire.io")) return null;
    let widgetMatch = parsedFrameUrl.pathname.match(/^\/widget\/([A-Za-z0-9]+)\/([1-9]\d*)\/?$/),
      jobPathMatch = parsedParentUrl.pathname.match(/^\/([a-z0-9]+(?:-[a-z0-9]+)*)-([a-z0-9]+)\/([a-z0-9]+(?:-[a-z0-9]+)*)-([1-9]\d*)\/?$/),
      jobId = getSingleSearchParam(parsedParentUrl, "ti_id");
    if (!widgetMatch
      || !jobPathMatch
      || !jobId
      || widgetMatch[1].toLowerCase() !== jobPathMatch[2]
      || widgetMatch[2] !== jobPathMatch[4]
      || parsedFrameUrl.searchParams.has("ti_id") && getSingleSearchParam(parsedFrameUrl, "ti_id") !== jobId
      || parsedFrameUrl.searchParams.has("host")
        && getSingleSearchParam(parsedFrameUrl, "host") !== parsedParentUrl.hostname)
      return null;
    return { jobId: jobId, parentUrl: parsedParentUrl.href }
  } catch {
    return null
  }
}
function matchesGoHireSubmissionParent(frameUrl, parentUrl, jobId) {
  return resolveGoHireSubmissionParent(frameUrl, parentUrl)?.jobId === jobId
}
function matchesGoHireFrameUrl(frameUrl, otherFrameUrl) {
  try {
    let parsedFrameUrl = new URL(frameUrl),
      parsedOtherFrameUrl = new URL(otherFrameUrl);
    if (![parsedFrameUrl, parsedOtherFrameUrl].every(url => isExactHttpsHost(url, "app.gohire.io") && /^\/widget\/[A-Za-z0-9]+\/[1-9]\d*\/?$/.test(url.pathname)))
      return false;
    return parsedFrameUrl.search = parsedFrameUrl.searchParams.toString(),
      parsedOtherFrameUrl.search = parsedOtherFrameUrl.searchParams.toString(),
      parsedFrameUrl.href === parsedOtherFrameUrl.href
  } catch {
    return false
  }
}
