import { readIcimsBrandedJob } from "../../core/icims-branded";
import { rewriteIntuitAtsApplyAnchor } from "./intuit-ats-entry";
export function buildBrandedAtsApplyUrl(pageHref, applyHref, jobId) {
  try {
    const pageUrl = new URL(pageHref);
    const applyUrl = new URL(applyHref, pageUrl);
    if (pageUrl.protocol !== "https:" || applyUrl.protocol !== "https:" || !jobId.trim()) return null;
    const isStrykerWorkdayApply = pageUrl.hostname === "careers.stryker.com" && /^\/[^/]+\/job\/[a-f0-9]+\/?$/i.test(pageUrl.pathname) && applyUrl.hostname === "stryker.wd1.myworkdayjobs.com" && /^\/StrykerCareers\/job\/[^/]+\/[^/]+_R\d+\/?$/.test(applyUrl.pathname);
    if (!isStrykerWorkdayApply || applyUrl.searchParams.has("ti_id")) return null;
    applyUrl.searchParams.set("ti_id", jobId);
    return applyUrl.href;
  } catch {
    return null;
  }
}
function rewriteHomeDepotApplyAnchor(anchor, jobId, previousJobId?) {
  const ownerDocument = anchor.ownerDocument;
  const pageLocation = ownerDocument.location;
  if (pageLocation.protocol !== "https:" || !/^\/job\/\d+\/[^/]+\/?$/.test(pageLocation.pathname) || !anchor.matches("a.apply-btn[href]:not([download])") || !jobId.trim()) return false;
  const applyUrl = new URL(anchor.href);
  const requisitionId = applyUrl.pathname.match(/^\/(?:[a-z]{2}-[a-z]{2}\/)?CareerDepot\/job\/(?:[^/]+\/)*[^/]+_(Req\d+)\/apply\/?$/i)?.[1];
  if (applyUrl.origin !== "https://homedepot.wd5.myworkdayjobs.com" || !requisitionId) return false;
  const existingJobId = applyUrl.searchParams.get("ti_id");
  if (existingJobId === jobId || existingJobId && existingJobId !== previousJobId) return false;
  const hasMatchingJobPosting = Array.from(ownerDocument.querySelectorAll('script[type="application/ld+json"]')).some(script => {
    try {
      const jobPosting = JSON.parse(script.textContent || "");
      return jobPosting?.["@type"] === "JobPosting" && jobPosting.identifier?.value?.toLowerCase() === requisitionId.toLowerCase();
    } catch {
      return false;
    }
  });
  return !!hasMatchingJobPosting && (applyUrl.searchParams.set("ti_id", jobId), anchor.href = applyUrl.href, true);
}
export function rewriteHomeDepotApplyAnchors(doc, jobId, previousJobId) {
  if (doc.location.hostname === "careers.homedepot.com") for (const anchor of doc.querySelectorAll("a.apply-btn[href]")) rewriteHomeDepotApplyAnchor(anchor, jobId, previousJobId);
}
export function rewriteBrandedAtsApplyAnchor(anchor, jobId) {
  if (anchor.ownerDocument.location.hostname === "jobs.intuit.com") return rewriteIntuitAtsApplyAnchor(anchor, jobId);
  if (anchor.ownerDocument.location.hostname === "careers.homedepot.com") return rewriteHomeDepotApplyAnchor(anchor, jobId);
  if (anchor.hasAttribute("download")) return false;
  const anchorLabel = (anchor.textContent || anchor.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim();
  if (!/^apply(?: now)?$/i.test(anchorLabel)) return false;
  const ownerDocument = anchor.ownerDocument;
  const pageUrl = new URL(ownerDocument.location.href);
  if (pageUrl.hostname === "careers.stryker.com") {
    if (!anchor.matches("#job-details-main-content a.apply-button")) return false;
    const strykerApplyUrl = new URL(anchor.href);
    const requisitionId = strykerApplyUrl.pathname.match(/_(R\d+)\/?$/)?.[1];
    const hasMatchingJobPosting = Array.from(ownerDocument.querySelectorAll('script[type="application/ld+json"]')).some(script => {
      try {
        const jobPosting = JSON.parse(script.textContent || "");
        const jobPostingUrl = new URL(jobPosting.url);
        return jobPosting["@type"] === "JobPosting" && jobPostingUrl.origin === pageUrl.origin && jobPostingUrl.pathname === pageUrl.pathname && jobPosting.identifier?.value === requisitionId;
      } catch {
        return false;
      }
    });
    if (!hasMatchingJobPosting) return false;
  }
  let rewrittenHref = null;
  if (pageUrl.hostname === "careers.stryker.com") rewrittenHref = buildBrandedAtsApplyUrl(pageUrl.href, anchor.href, jobId);else {
    const icimsJob = readIcimsBrandedJob(ownerDocument, pageUrl.href);
    if (!icimsJob || !jobId.trim()) return false;
    const anchorUrl = new URL(anchor.href, pageUrl);
    const expectedApplyUrl = new URL(icimsJob.applyUrl);
    if (anchorUrl.searchParams.has("ti_id") || (expectedApplyUrl.searchParams.delete("ti_id"), anchorUrl.href !== expectedApplyUrl.href)) return false;
    anchorUrl.searchParams.set("ti_id", jobId);
    rewrittenHref = anchorUrl.href;
  }
  return !!rewrittenHref && (anchor.href = rewrittenHref, true);
}
