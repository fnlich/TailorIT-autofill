var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "buildBrandedAtsApplyUrl", () => buildBrandedAtsApplyUrl),
  parcelHelpers.export(
    exports,
    "rewriteHomeDepotApplyAnchors",
    () => rewriteHomeDepotApplyAnchors
  ),
  parcelHelpers.export(
    exports,
    "rewriteBrandedAtsApplyAnchor",
    () => rewriteBrandedAtsApplyAnchor
  );
var _icimsBranded = require("../../core/icims-branded"),
  _intuitAtsEntry = require("./intuit-ats-entry");
function buildBrandedAtsApplyUrl(pageHref, applyHref, jobId) {
  try {
    let pageUrl = new URL(pageHref),
      applyUrl = new URL(applyHref, pageUrl);
    if ("https:" !== pageUrl.protocol || "https:" !== applyUrl.protocol || !jobId.trim()) return null;
    let isStrykerWorkdayApply = "careers.stryker.com" === pageUrl.hostname
      && /^\/[^/]+\/job\/[a-f0-9]+\/?$/i.test(pageUrl.pathname)
      && "stryker.wd1.myworkdayjobs.com" === applyUrl.hostname
      && /^\/StrykerCareers\/job\/[^/]+\/[^/]+_R\d+\/?$/.test(applyUrl.pathname);
    if (!isStrykerWorkdayApply || applyUrl.searchParams.has("ti_id")) return null;
    return applyUrl.searchParams.set("ti_id", jobId), applyUrl.href
  } catch {
    return null
  }
}
function rewriteHomeDepotApplyAnchor(anchor, jobId, previousJobId) {
  let ownerDocument = anchor.ownerDocument,
    pageLocation = ownerDocument.location;
  if ("https:" !== pageLocation.protocol
    || !/^\/job\/\d+\/[^/]+\/?$/.test(pageLocation.pathname)
    || !anchor.matches("a.apply-btn[href]:not([download])")
    || !jobId.trim())
    return false;
  let applyUrl = new URL(anchor.href),
    requisitionId = applyUrl.pathname.match(/^\/(?:[a-z]{2}-[a-z]{2}\/)?CareerDepot\/job\/(?:[^/]+\/)*[^/]+_(Req\d+)\/apply\/?$/i)?.[1];
  if ("https://homedepot.wd5.myworkdayjobs.com" !== applyUrl.origin || !requisitionId) return false;
  let existingJobId = applyUrl.searchParams.get("ti_id");
  if (existingJobId === jobId || existingJobId && existingJobId !== previousJobId) return false;
  let hasMatchingJobPosting = Array.from(ownerDocument.querySelectorAll('script[type="application/ld+json"]'))
    .some(script => {
      try {
        let jobPosting = JSON.parse(script.textContent || "");
        return jobPosting?.["@type"] === "JobPosting"
          && jobPosting.identifier?.value?.toLowerCase() === requisitionId.toLowerCase()
      } catch {
        return false
      }
    });
  return !!hasMatchingJobPosting && (applyUrl.searchParams.set("ti_id", jobId),
    anchor.href = applyUrl.href,
    true)
}
function rewriteHomeDepotApplyAnchors(doc, jobId, previousJobId) {
  if ("careers.homedepot.com" === doc.location.hostname)
    for (let anchor of doc.querySelectorAll("a.apply-btn[href]"))
      rewriteHomeDepotApplyAnchor(anchor, jobId, previousJobId)
}
function rewriteBrandedAtsApplyAnchor(anchor, jobId) {
  if ("jobs.intuit.com" === anchor.ownerDocument.location.hostname)
    return (0, _intuitAtsEntry.rewriteIntuitAtsApplyAnchor)(anchor, jobId);
  if ("careers.homedepot.com" === anchor.ownerDocument.location.hostname) return rewriteHomeDepotApplyAnchor(anchor, jobId);
  if (anchor.hasAttribute("download")) return false;
  let anchorLabel = (anchor.textContent || anchor.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim();
  if (!/^apply(?: now)?$/i.test(anchorLabel)) return false;
  let ownerDocument = anchor.ownerDocument,
    pageUrl = new URL(ownerDocument.location.href);
  if ("careers.stryker.com" === pageUrl.hostname) {
    if (!anchor.matches("#job-details-main-content a.apply-button")) return false;
    let strykerApplyUrl = new URL(anchor.href),
      requisitionId = strykerApplyUrl.pathname.match(/_(R\d+)\/?$/)?.[1],
      hasMatchingJobPosting = Array.from(ownerDocument.querySelectorAll('script[type="application/ld+json"]'))
        .some(script => {
          try {
            let jobPosting = JSON.parse(script.textContent || ""),
              jobPostingUrl = new URL(jobPosting.url);
            return "JobPosting" === jobPosting["@type"]
              && jobPostingUrl.origin === pageUrl.origin
              && jobPostingUrl.pathname === pageUrl.pathname
              && jobPosting.identifier?.value === requisitionId
          } catch {
            return false
          }
        });
    if (!hasMatchingJobPosting) return false
  }
  let rewrittenHref = null;
  if ("careers.stryker.com" === pageUrl.hostname) rewrittenHref = buildBrandedAtsApplyUrl(pageUrl.href, anchor.href, jobId);
  else {
    let icimsJob = (0, _icimsBranded.readIcimsBrandedJob)(ownerDocument, pageUrl.href);
    if (!icimsJob || !jobId.trim()) return false;
    let anchorUrl = new URL(anchor.href, pageUrl),
      expectedApplyUrl = new URL(icimsJob.applyUrl);
    if (anchorUrl.searchParams.has("ti_id")
      || (expectedApplyUrl.searchParams.delete("ti_id"),
        anchorUrl.href !== expectedApplyUrl.href)) return false;
    anchorUrl.searchParams.set("ti_id", jobId),
      rewrittenHref = anchorUrl.href
  }
  return !!rewrittenHref && (anchor.href = rewrittenHref, true)
}
