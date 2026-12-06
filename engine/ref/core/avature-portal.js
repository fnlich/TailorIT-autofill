var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "readAvaturePortal", () => readAvaturePortal);
let AVATURE_PORTAL_PAGES = new Set([
  "JobDetail", "Login", "Register", "RegisterEdit", "ApplicationMethods", "ApplicationForm",
  "ApplicationQuestions", "ApplicationReview", "JobApplication", "YourInformation",
  "CompleteApplication", "GeneralInfo", "LocationAndProfile", "LinkedInApplicationForm",
  "InviteToApply", "EEODiversity"
]);
function readAvaturePortal(portalDocument, pageUrl) {
  if (!portalDocument?.querySelectorAll) return false;
  try {
    let parsedUrl = new URL(pageUrl);
    if (!/^https?:$/.test(parsedUrl.protocol)) return false;
    if (portalDocument.location?.href) {
      let locationUrl = new URL(portalDocument.location.href);
      if (locationUrl.origin !== parsedUrl.origin || locationUrl.pathname !== parsedUrl.pathname) return false
    }
    let portalMeta = new Map;
    for (let metaTag of portalDocument.querySelectorAll('meta[name^="avature.portal."]')) {
      let metaName = metaTag.getAttribute("name") || "",
        metaContent = metaTag.getAttribute("content")?.trim() || "";
      if (portalMeta.has(metaName) && portalMeta.get(metaName) !== metaContent) return false;
      portalMeta.set(metaName, metaContent)
    }
    let portalId = portalMeta.get("avature.portal.id") || "",
      portalName = portalMeta.get("avature.portal.name") || "",
      portalUrlPath = portalMeta.get("avature.portal.urlPath") || "",
      portalLang = portalMeta.get("avature.portal.lang") || "",
      portalPage = portalMeta.get("avature.portal.page") || "";
    if (!/^\d+$/.test(portalId)
      || !portalName
      || !/^[\w-]+$/.test(portalUrlPath)
      || !/^[a-z]{2}(?:[_-][A-Z]{2})?$/.test(portalLang)
      || !AVATURE_PORTAL_PAGES.has(portalPage))
      return false;
    let pathSegments = parsedUrl.pathname.split("/").filter(Boolean);
    return pathSegments[0] === portalLang && pathSegments[1] === portalUrlPath && pathSegments[2] === portalPage
  } catch {
    return false
  }
}
