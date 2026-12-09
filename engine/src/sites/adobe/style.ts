import { ADOBE_APPLY_PAGE_LAYOUT_FIX_STYLE_ID } from "../../constants/sites/adobe";
import { CONTAINER_WIDTH_FIX_CSS } from "../../constants/sites/shared";
export { ADOBE_APPLY_PAGE_LAYOUT_FIX_STYLE_ID };
export { CONTAINER_WIDTH_FIX_CSS as ADOBE_APPLY_PAGE_LAYOUT_FIX_CSS };
export function injectAdobeApplyPageLayoutFix(doc = document) {
  const existingStyle = doc.getElementById(ADOBE_APPLY_PAGE_LAYOUT_FIX_STYLE_ID);
  if (existingStyle) return existingStyle;
  const styleElement = doc.createElement("style");
  styleElement.id = ADOBE_APPLY_PAGE_LAYOUT_FIX_STYLE_ID;
  styleElement.textContent = CONTAINER_WIDTH_FIX_CSS;
  doc.head.appendChild(styleElement);
  return styleElement;
}
