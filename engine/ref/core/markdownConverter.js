var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "extractCleanedHtml", () => extractCleanedHtml);
let MAX_HTML_LENGTH = 2e5,
  MAX_IFRAME_SRCS = 5,
  MIN_IFRAME_AREA = 5e3,
  IGNORED_IFRAME_SRC_PATTERN = /^(about|data|javascript|blob|chrome-extension|file):/i;
function collectIframeSrcs() {
  let iframeCandidates = [];
  document.querySelectorAll("iframe")
    .forEach(iframe => {
      let visibility = iframe.ownerDocument.defaultView?.getComputedStyle(iframe).visibility;
      if ("hidden" === visibility || "collapse" === visibility) return;
      let rawSrc = (iframe.getAttribute("src") || "").trim();
      if (!rawSrc || IGNORED_IFRAME_SRC_PATTERN.test(rawSrc)) return;
      let area = (iframe.offsetWidth || 0) * (iframe.offsetHeight || 0);
      if (!(area < MIN_IFRAME_AREA))
        try {
          let resolvedUrl = new URL(rawSrc, document.baseURI);
          if ("http:" !== resolvedUrl.protocol && "https:" !== resolvedUrl.protocol) return;
          iframeCandidates.push({ src: resolvedUrl.toString(), area: area })
        } catch {}
    });
  let maxAreaBySrc = new Map;
  for (let{ src: src, area: area }of iframeCandidates) {
    let existingArea = maxAreaBySrc.get(src) ?? -1;
    area > existingArea && maxAreaBySrc.set(src, area)
  }
  return Array
    .from(maxAreaBySrc.entries())
    .sort((entryA, entryB) => entryB[1] - entryA[1])
    .slice(
      0,
      MAX_IFRAME_SRCS
    )
    .map(([src]) => src)
}
function extractCleanedHtml() {
  try {
    let body = document.body;
    if (!body) return { html: "", iframeSrcs: [] };
    let iframeSrcs = collectIframeSrcs(),
      clonedBody = body.cloneNode(true);
    clonedBody.querySelectorAll("[data-plasmo], plasmo-csui, [id^='plasmo']")
      .forEach(plasmoElement => plasmoElement.remove()),
      clonedBody.querySelectorAll("script, style, noscript, svg, iframe, link, meta")
        .forEach(ignoredElement => ignoredElement.remove()),
      clonedBody.querySelectorAll("*")
        .forEach(element => {
          element.removeAttribute("style"),
            element.removeAttribute("class"),
            Array.from(element.attributes)
              .forEach(attribute => {
                attribute.name.startsWith("data-") && element.removeAttribute(attribute.name)
              })
        });
    let html = clonedBody.innerHTML || "",
      truncatedHtml = html.length > MAX_HTML_LENGTH ? html.slice(0, MAX_HTML_LENGTH) : html;
    return { html: truncatedHtml, iframeSrcs: iframeSrcs }
  } catch (error) {
    return console.error("[extractCleanedHtml] Error:", error),
      { html: "", iframeSrcs: [] }
  }
}
