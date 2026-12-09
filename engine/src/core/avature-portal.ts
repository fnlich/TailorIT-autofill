import { AVATURE_PORTAL_PAGES } from "../constants/core";
export function readAvaturePortal(portalDocument, pageUrl) {
  if (!portalDocument?.querySelectorAll) return false;
  try {
    const parsedUrl = new URL(pageUrl);
    if (!/^https?:$/.test(parsedUrl.protocol)) return false;
    if (portalDocument.location?.href) {
      const locationUrl = new URL(portalDocument.location.href);
      if (locationUrl.origin !== parsedUrl.origin || locationUrl.pathname !== parsedUrl.pathname) return false;
    }
    const portalMeta = new Map();
    for (const metaTag of portalDocument.querySelectorAll('meta[name^="avature.portal."]')) {
      const metaName = metaTag.getAttribute("name") || "";
      const metaContent = metaTag.getAttribute("content")?.trim() || "";
      if (portalMeta.has(metaName) && portalMeta.get(metaName) !== metaContent) return false;
      portalMeta.set(metaName, metaContent);
    }
    const portalId = portalMeta.get("avature.portal.id") || "";
    const portalName = portalMeta.get("avature.portal.name") || "";
    const portalUrlPath = portalMeta.get("avature.portal.urlPath") || "";
    const portalLang = portalMeta.get("avature.portal.lang") || "";
    const portalPage = portalMeta.get("avature.portal.page") || "";
    if (!/^\d+$/.test(portalId) || !portalName || !/^[\w-]+$/.test(portalUrlPath) || !/^[a-z]{2}(?:[_-][A-Z]{2})?$/.test(portalLang) || !AVATURE_PORTAL_PAGES.has(portalPage)) return false;
    const pathSegments = parsedUrl.pathname.split("/").filter(Boolean);
    return pathSegments[0] === portalLang && pathSegments[1] === portalUrlPath && pathSegments[2] === portalPage;
  } catch {
    return false;
  }
}
