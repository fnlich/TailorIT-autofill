var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "ADOBE_APPLY_PAGE_LAYOUT_FIX_STYLE_ID",
    () => ADOBE_APPLY_PAGE_LAYOUT_FIX_STYLE_ID
  ),
  parcelHelpers.export(
    exports,
    "ADOBE_APPLY_PAGE_LAYOUT_FIX_CSS",
    () => ADOBE_APPLY_PAGE_LAYOUT_FIX_CSS
  ),
  parcelHelpers.export(
    exports,
    "injectAdobeApplyPageLayoutFix",
    () => injectAdobeApplyPageLayoutFix
  );
let ADOBE_APPLY_PAGE_LAYOUT_FIX_STYLE_ID = "tailorit-adobe-apply-page-layout-fix",
  ADOBE_APPLY_PAGE_LAYOUT_FIX_CSS = `
.apply-page .container {
  width: auto !important;
}
`.trim();
function injectAdobeApplyPageLayoutFix(doc = document) {
  let existingStyle = doc.getElementById(ADOBE_APPLY_PAGE_LAYOUT_FIX_STYLE_ID);
  if (existingStyle) return existingStyle;
  let styleElement = doc.createElement("style");
  return styleElement.id = ADOBE_APPLY_PAGE_LAYOUT_FIX_STYLE_ID,
    styleElement.textContent = ADOBE_APPLY_PAGE_LAYOUT_FIX_CSS,
    doc.head.appendChild(styleElement),
    styleElement
}
