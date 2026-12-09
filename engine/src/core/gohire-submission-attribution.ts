const getSingleSearchParam = (url, paramName) => {
  const values = url.searchParams.getAll(paramName);
  return values.length === 1 && values[0] && values[0].trim() === values[0] ? values[0] : null;
};
const isExactHttpsHost = (url, hostname) => url.protocol === "https:" && url.hostname === hostname && !url.port && !url.username && !url.password;
export function resolveGoHireSubmissionParent(frameUrl, parentUrl) {
  try {
    const parsedFrameUrl = new URL(frameUrl);
    const parsedParentUrl = new URL(parentUrl);
    if (!isExactHttpsHost(parsedFrameUrl, "app.gohire.io") || !isExactHttpsHost(parsedParentUrl, "jobs.gohire.io")) return null;
    const widgetMatch = parsedFrameUrl.pathname.match(/^\/widget\/([A-Za-z0-9]+)\/([1-9]\d*)\/?$/);
    const jobPathMatch = parsedParentUrl.pathname.match(/^\/([a-z0-9]+(?:-[a-z0-9]+)*)-([a-z0-9]+)\/([a-z0-9]+(?:-[a-z0-9]+)*)-([1-9]\d*)\/?$/);
    const jobId = getSingleSearchParam(parsedParentUrl, "ti_id");
    if (!widgetMatch || !jobPathMatch || !jobId || widgetMatch[1].toLowerCase() !== jobPathMatch[2] || widgetMatch[2] !== jobPathMatch[4] || parsedFrameUrl.searchParams.has("ti_id") && getSingleSearchParam(parsedFrameUrl, "ti_id") !== jobId || parsedFrameUrl.searchParams.has("host") && getSingleSearchParam(parsedFrameUrl, "host") !== parsedParentUrl.hostname) return null;
    return {
      jobId,
      parentUrl: parsedParentUrl.href
    };
  } catch {
    return null;
  }
}
export function matchesGoHireSubmissionParent(frameUrl, parentUrl, jobId) {
  return resolveGoHireSubmissionParent(frameUrl, parentUrl)?.jobId === jobId;
}
export function matchesGoHireFrameUrl(frameUrl, otherFrameUrl) {
  try {
    const parsedFrameUrl = new URL(frameUrl);
    const parsedOtherFrameUrl = new URL(otherFrameUrl);
    if (![parsedFrameUrl, parsedOtherFrameUrl].every(url => isExactHttpsHost(url, "app.gohire.io") && /^\/widget\/[A-Za-z0-9]+\/[1-9]\d*\/?$/.test(url.pathname))) return false;
    parsedFrameUrl.search = parsedFrameUrl.searchParams.toString();
    parsedOtherFrameUrl.search = parsedOtherFrameUrl.searchParams.toString();
    return parsedFrameUrl.href === parsedOtherFrameUrl.href;
  } catch {
    return false;
  }
}
