import { PHENOM_APPLY_PAGE_LAYOUT_FIX_STYLE_ID, FORM_WIDTH_FIX_CSS, PHENOM_APPLY_PAGE_LAYOUT_FIX_CSS } from "../../constants/sites/phenom";
export { PHENOM_APPLY_PAGE_LAYOUT_FIX_STYLE_ID };
export { PHENOM_APPLY_PAGE_LAYOUT_FIX_CSS };
export function getPhenomApplyPageLayoutFixCss(hostname) {
  return hostname === "careers.wexinc.com" ? FORM_WIDTH_FIX_CSS : PHENOM_APPLY_PAGE_LAYOUT_FIX_CSS;
}
export function injectPhenomApplyPageLayoutFix(targetDocument = document) {
  const existingStyle = targetDocument.getElementById(PHENOM_APPLY_PAGE_LAYOUT_FIX_STYLE_ID);
  if (existingStyle) return existingStyle;
  const styleElement = targetDocument.createElement("style");
  styleElement.id = PHENOM_APPLY_PAGE_LAYOUT_FIX_STYLE_ID;
  styleElement.textContent = getPhenomApplyPageLayoutFixCss(targetDocument.location?.hostname ?? "");
  targetDocument.head.appendChild(styleElement);
  return styleElement;
}
