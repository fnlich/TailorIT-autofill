import { MAX_HTML_LENGTH, MAX_IFRAME_SRCS, MIN_IFRAME_AREA, IGNORED_IFRAME_SRC_PATTERN } from "../constants/core";
function collectIframeSrcs() {
  const iframeCandidates = [];
  document.querySelectorAll("iframe").forEach(iframe => {
    const visibility = iframe.ownerDocument.defaultView?.getComputedStyle(iframe).visibility;
    if (visibility === "hidden" || visibility === "collapse") return;
    const rawSrc = (iframe.getAttribute("src") || "").trim();
    if (!rawSrc || IGNORED_IFRAME_SRC_PATTERN.test(rawSrc)) return;
    const area = (iframe.offsetWidth || 0) * (iframe.offsetHeight || 0);
    if (!(area < MIN_IFRAME_AREA)) try {
      const resolvedUrl = new URL(rawSrc, document.baseURI);
      if (resolvedUrl.protocol !== "http:" && resolvedUrl.protocol !== "https:") return;
      iframeCandidates.push({
        src: resolvedUrl.toString(),
        area
      });
    } catch {}
  });
  const maxAreaBySrc = new Map();
  for (const {
    src,
    area
  } of iframeCandidates) {
    const existingArea = maxAreaBySrc.get(src) ?? -1;
    if (area > existingArea) maxAreaBySrc.set(src, area);
  }
  return Array.from(maxAreaBySrc.entries()).sort((entryA, entryB) => entryB[1] - entryA[1]).slice(0, MAX_IFRAME_SRCS).map(([src]) => src);
}
export function extractCleanedHtml() {
  try {
    const body = document.body;
    if (!body) return {
      html: "",
      iframeSrcs: []
    };
    const iframeSrcs = collectIframeSrcs();
    const clonedBody = body.cloneNode(true) as HTMLElement;
    clonedBody.querySelectorAll("[data-plasmo], plasmo-csui, [id^='plasmo']").forEach(plasmoElement => plasmoElement.remove());
    clonedBody.querySelectorAll("script, style, noscript, svg, iframe, link, meta").forEach(ignoredElement => ignoredElement.remove());
    clonedBody.querySelectorAll("*").forEach(element => {
      element.removeAttribute("style");
      element.removeAttribute("class");
      Array.from(element.attributes).forEach(attribute => {
        if (attribute.name.startsWith("data-")) element.removeAttribute(attribute.name);
      });
    });
    const html = clonedBody.innerHTML || "";
    const truncatedHtml = html.length > MAX_HTML_LENGTH ? html.slice(0, MAX_HTML_LENGTH) : html;
    return {
      html: truncatedHtml,
      iframeSrcs
    };
  } catch (error) {
    console.error("[extractCleanedHtml] Error:", error);
    return {
      html: "",
      iframeSrcs: []
    };
  }
}
