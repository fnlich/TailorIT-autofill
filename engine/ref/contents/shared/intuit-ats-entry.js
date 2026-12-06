var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function buildIntuitAtsApplyUrl(params) {
  try {
    let sourceUrl = new URL(params.sourceHref),
      jobPathMatch = sourceUrl.pathname.match(/^\/job\/[^/]+\/[^/]+\/27595\/(\d+)\/?$/),
      jobIdParams = sourceUrl.searchParams.getAll("ti_id");
    if ("https://jobs.intuit.com" !== sourceUrl.origin
      || sourceUrl.username
      || sourceUrl.password
      || !jobPathMatch
      || params.anchorJobId !== jobPathMatch[1]
      || 1 !== jobIdParams.length
      || !jobIdParams[0]
      || jobIdParams[0] !== params.jobId)
      return null;
    let posting = params.posting;
    if (!posting
      || "JobPosting" !== posting["@type"]
      || "string" != typeof posting.identifier
      || !/^\d+$/.test(posting.identifier)
      || "string" != typeof posting.url)
      return null;
    let postingUrl = new URL(posting.url);
    if (postingUrl.origin !== sourceUrl.origin || postingUrl.pathname !== sourceUrl.pathname) return null;
    let applyUrls = [params.targetHref, params.configuredHref, params.dataApplyHref].map(href => new URL(href, sourceUrl));
    for (let applyUrl of applyUrls) {
      if ("https://intuit.avature.net" !== applyUrl.origin
        || applyUrl.username
        || applyUrl.password
        || applyUrl.hash
        || !/^\/(?:en_US\/)?externalCareers\/JobApplication$/.test(applyUrl.pathname)
        || 1 !== applyUrl.searchParams.getAll("pipelineId").length
        || applyUrl.searchParams.get("pipelineId") !== posting.identifier
        || applyUrl.searchParams.getAll("ti_id").length > 1
        || applyUrl.searchParams.has("ti_id") && applyUrl.searchParams.get("ti_id") !== params.jobId)
        return null;
      applyUrl.searchParams.delete("ti_id")
    }
    let cidValues = applyUrls.flatMap(url => url.searchParams.getAll("cid"));
    if (applyUrls.some(url => url.searchParams.getAll("cid").length > 1)
      || new Set(cidValues).size > 1
      || (applyUrls.forEach(url => url.searchParams.delete("cid")),
        applyUrls.some(url => url.href !== applyUrls[0].href)))
      return null;
    return applyUrls[0].searchParams.set("ti_id", params.jobId),
      cidValues.length && applyUrls[0].searchParams.set("cid", cidValues[0]),
      applyUrls[0].href
  } catch {
    return null
  }
}
function stripCidParam(href) {
  let url = new URL(href);
  return url.searchParams.getAll("cid").length > 1 ? "" : (url.searchParams.delete("cid"), url.href)
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "buildIntuitAtsApplyUrl", () => buildIntuitAtsApplyUrl),
  parcelHelpers.export(
    exports,
    "rewriteIntuitAtsApplyAnchor",
    () => rewriteIntuitAtsApplyAnchor
  );
let rewrittenAnchorCache = new WeakMap;
function rewriteIntuitAtsApplyAnchor(anchor, jobId) {
  if (!anchor.matches('a.job-apply[data-selector-name="job-apply-link"]')
    || anchor.hasAttribute("download")
    || !["", "_self"].includes(anchor.getAttribute("target") || ""))
    return false;
  let ownerDoc = anchor.ownerDocument,
    applyUrlMetas = ownerDoc.querySelectorAll('meta[name="search-job-apply-url"]');
  if (1 !== applyUrlMetas.length) return false;
  let targetHref = anchor.href,
    preservedCid = null,
    cachedRewrite = rewrittenAnchorCache.get(anchor);
  if (cachedRewrite && cachedRewrite.source === stripCidParam(ownerDoc.location.href) && cachedRewrite.jobId === jobId)
    try {
      let targetUrl = new URL(targetHref),
        jobIdParams = targetUrl.searchParams.getAll("ti_id"),
        cidParams = targetUrl.searchParams.getAll("cid");
      if (jobIdParams.length > 1
        && jobIdParams.every(jobIdParam => jobIdParam === jobId)
        && cidParams.length <= 1
        && anchor.getAttribute("data-apply-url") === cachedRewrite.href) {
        let cachedUrl = new URL(cachedRewrite.href);
        targetUrl.searchParams.delete("ti_id"),
          cachedUrl.searchParams.delete("ti_id"),
          cachedUrl.searchParams.delete("cid"),
          preservedCid = cidParams[0] ?? null,
          targetUrl.searchParams.delete("cid"),
          targetUrl.href === cachedUrl.href ? targetHref = targetUrl.href : preservedCid = null
      }
    } catch {}
  let builtApplyUrls = Array.from(ownerDoc.querySelectorAll('script[type="application/ld+json"]'))
    .flatMap(script => {
      try {
        let applyUrl = buildIntuitAtsApplyUrl({
          sourceHref: ownerDoc.location.href,
          targetHref: targetHref,
          configuredHref: applyUrlMetas[0].getAttribute("content") || "",
          dataApplyHref: anchor.getAttribute("data-apply-url") || "",
          posting: JSON.parse(script.textContent || ""),
          anchorJobId: anchor.getAttribute("data-job-id") || "",
          jobId: jobId
        });
        return applyUrl ? [applyUrl] : []
      } catch {
        return []
      }
    });
  if (1 !== builtApplyUrls.length
    || anchor.href === builtApplyUrls[0] && anchor.getAttribute("data-apply-url") === builtApplyUrls[0]) return false;
  let rewrittenUrl = new URL(builtApplyUrls[0]);
  return null !== preservedCid && rewrittenUrl.searchParams.set("cid", preservedCid),
    rewrittenAnchorCache.set(anchor, {
      source: stripCidParam(ownerDoc.location.href),
      href: rewrittenUrl.href,
      jobId: jobId
    }),
    anchor.href = rewrittenUrl.href,
    anchor.setAttribute("data-apply-url", rewrittenUrl.href),
    true
}
