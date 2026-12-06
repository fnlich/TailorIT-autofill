var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "PHENOM_APPLY_PAGE_LAYOUT_FIX_STYLE_ID",
    () => PHENOM_APPLY_PAGE_LAYOUT_FIX_STYLE_ID
  ),
  parcelHelpers.export(
    exports,
    "PHENOM_APPLY_PAGE_LAYOUT_FIX_CSS",
    () => PHENOM_APPLY_PAGE_LAYOUT_FIX_CSS
  ),
  parcelHelpers.export(
    exports,
    "getPhenomApplyPageLayoutFixCss",
    () => getPhenomApplyPageLayoutFixCss
  ),
  parcelHelpers.export(
    exports,
    "injectPhenomApplyPageLayoutFix",
    () => injectPhenomApplyPageLayoutFix
  );
let PHENOM_APPLY_PAGE_LAYOUT_FIX_STYLE_ID = "tailorit-phenom-apply-page-layout-fix",
  CONTAINER_WIDTH_FIX_CSS = `
.apply-page .container {
  width: auto !important;
}
`.trim(),
  FORM_WIDTH_FIX_CSS = `
.apply-page .phenom-form-container,
.apply-page .form-wrapper.widget-container,
.apply-page form.rjsf {
  max-width: 100% !important;
}

.apply-page .form-wrapper.widget-container,
.apply-page form.rjsf {
  width: 100% !important;
  box-sizing: border-box;
}

.apply-page .form-wrapper.widget-container {
  margin-right: 0 !important;
}
`.trim(),
  PHENOM_APPLY_PAGE_LAYOUT_FIX_CSS = `
${CONTAINER_WIDTH_FIX_CSS}

${FORM_WIDTH_FIX_CSS}
`.trim();
function getPhenomApplyPageLayoutFixCss(hostname) {
  return "careers.wexinc.com" === hostname ? FORM_WIDTH_FIX_CSS : PHENOM_APPLY_PAGE_LAYOUT_FIX_CSS
}
function injectPhenomApplyPageLayoutFix(targetDocument = document) {
  let existingStyle = targetDocument.getElementById(PHENOM_APPLY_PAGE_LAYOUT_FIX_STYLE_ID);
  if (existingStyle) return existingStyle;
  let styleElement = targetDocument.createElement("style");
  return styleElement.id = PHENOM_APPLY_PAGE_LAYOUT_FIX_STYLE_ID,
    styleElement.textContent = getPhenomApplyPageLayoutFixCss(targetDocument.location?.hostname ?? ""),
    targetDocument.head.appendChild(styleElement),
    styleElement
}
