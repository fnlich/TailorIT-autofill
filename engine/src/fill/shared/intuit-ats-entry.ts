export function buildIntuitAtsApplyUrl(params) {
  try {
    const sourceUrl = new URL(params.sourceHref);
    const jobPathMatch = sourceUrl.pathname.match(/^\/job\/[^/]+\/[^/]+\/27595\/(\d+)\/?$/);
    const jobIdParams = sourceUrl.searchParams.getAll("ti_id");
    if (sourceUrl.origin !== "https://jobs.intuit.com" || sourceUrl.username || sourceUrl.password || !jobPathMatch || params.anchorJobId !== jobPathMatch[1] || jobIdParams.length !== 1 || !jobIdParams[0] || jobIdParams[0] !== params.jobId) return null;
    const posting = params.posting;
    if (!posting || posting["@type"] !== "JobPosting" || typeof posting.identifier !== "string" || !/^\d+$/.test(posting.identifier) || typeof posting.url !== "string") return null;
    const postingUrl = new URL(posting.url);
    if (postingUrl.origin !== sourceUrl.origin || postingUrl.pathname !== sourceUrl.pathname) return null;
    const applyUrls = [params.targetHref, params.configuredHref, params.dataApplyHref].map(href => new URL(href, sourceUrl));
    for (const applyUrl of applyUrls) {
      if (applyUrl.origin !== "https://intuit.avature.net" || applyUrl.username || applyUrl.password || applyUrl.hash || !/^\/(?:en_US\/)?externalCareers\/JobApplication$/.test(applyUrl.pathname) || applyUrl.searchParams.getAll("pipelineId").length !== 1 || applyUrl.searchParams.get("pipelineId") !== posting.identifier || applyUrl.searchParams.getAll("ti_id").length > 1 || applyUrl.searchParams.has("ti_id") && applyUrl.searchParams.get("ti_id") !== params.jobId) return null;
      applyUrl.searchParams.delete("ti_id");
    }
    const cidValues = applyUrls.flatMap(url => url.searchParams.getAll("cid"));
    if (applyUrls.some(url => url.searchParams.getAll("cid").length > 1) || new Set(cidValues).size > 1 || (applyUrls.forEach(url => url.searchParams.delete("cid")), applyUrls.some(url => url.href !== applyUrls[0].href))) return null;
    applyUrls[0].searchParams.set("ti_id", params.jobId);
    if (cidValues.length) applyUrls[0].searchParams.set("cid", cidValues[0]);
    return applyUrls[0].href;
  } catch {
    return null;
  }
}
function stripCidParam(href) {
  const url = new URL(href);
  return url.searchParams.getAll("cid").length > 1 ? "" : (url.searchParams.delete("cid"), url.href);
}
const rewrittenAnchorCache = new WeakMap();
export function rewriteIntuitAtsApplyAnchor(anchor, jobId) {
  if (!anchor.matches('a.job-apply[data-selector-name="job-apply-link"]') || anchor.hasAttribute("download") || !["", "_self"].includes(anchor.getAttribute("target") || "")) return false;
  const ownerDoc = anchor.ownerDocument;
  const applyUrlMetas = ownerDoc.querySelectorAll('meta[name="search-job-apply-url"]');
  if (applyUrlMetas.length !== 1) return false;
  let targetHref = anchor.href;
  let preservedCid = null;
  const cachedRewrite = rewrittenAnchorCache.get(anchor);
  if (cachedRewrite && cachedRewrite.source === stripCidParam(ownerDoc.location.href) && cachedRewrite.jobId === jobId) try {
    const targetUrl = new URL(targetHref);
    const jobIdParams = targetUrl.searchParams.getAll("ti_id");
    const cidParams = targetUrl.searchParams.getAll("cid");
    if (jobIdParams.length > 1 && jobIdParams.every(jobIdParam => jobIdParam === jobId) && cidParams.length <= 1 && anchor.getAttribute("data-apply-url") === cachedRewrite.href) {
      const cachedUrl = new URL(cachedRewrite.href);
      targetUrl.searchParams.delete("ti_id");
      cachedUrl.searchParams.delete("ti_id");
      cachedUrl.searchParams.delete("cid");
      preservedCid = cidParams[0] ?? null;
      targetUrl.searchParams.delete("cid");
      if (targetUrl.href === cachedUrl.href) targetHref = targetUrl.href;else preservedCid = null;
    }
  } catch {}
  const builtApplyUrls = Array.from(ownerDoc.querySelectorAll('script[type="application/ld+json"]')).flatMap(script => {
    try {
      const applyUrl = buildIntuitAtsApplyUrl({
        sourceHref: ownerDoc.location.href,
        targetHref,
        configuredHref: applyUrlMetas[0].getAttribute("content") || "",
        dataApplyHref: anchor.getAttribute("data-apply-url") || "",
        posting: JSON.parse(script.textContent || ""),
        anchorJobId: anchor.getAttribute("data-job-id") || "",
        jobId
      });
      return applyUrl ? [applyUrl] : [];
    } catch {
      return [];
    }
  });
  if (builtApplyUrls.length !== 1 || anchor.href === builtApplyUrls[0] && anchor.getAttribute("data-apply-url") === builtApplyUrls[0]) return false;
  const rewrittenUrl = new URL(builtApplyUrls[0]);
  if (preservedCid !== null) rewrittenUrl.searchParams.set("cid", preservedCid);
  rewrittenAnchorCache.set(anchor, {
    source: stripCidParam(ownerDoc.location.href),
    href: rewrittenUrl.href,
    jobId
  });
  anchor.href = rewrittenUrl.href;
  anchor.setAttribute("data-apply-url", rewrittenUrl.href);
  return true;
}
