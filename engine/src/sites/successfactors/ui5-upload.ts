import { UPLOAD_COLLECTION_SELECTOR, UPLOAD_COLLECTION_ITEM_SELECTOR, FORM_GROUP_TAG, FORM_ITEM_TAG } from "../../constants/sites/successfactors";
function getComposedParent(node) {
  return node.parentElement || node.getRootNode?.()?.host || null;
}
function findComposedAncestorByTag(node, tagName) {
  for (let current = node; current; current = getComposedParent(current)) if (current.tagName === tagName) return current;
  return null;
}
function isComposedVisible(element) {
  if (element.isConnected === false || element.getClientRects?.().length === 0) return false;
  for (let current = element; current; current = getComposedParent(current)) {
    if (current.getAttribute?.("hidden") != null || current.getAttribute?.("aria-hidden") === "true") return false;
    const style = current.ownerDocument?.defaultView?.getComputedStyle(current);
    if (style?.display === "none" || style?.visibility === "hidden") return false;
  }
  return true;
}
function querySelectorAllDeep(root, selector) {
  const pendingRoots = [root];
  const visitedRoots = new Set();
  const matches = new Set();
  for (let i = 0; i < pendingRoots.length; i++) {
    const currentRoot = pendingRoots[i];
    if (!visitedRoots.has(currentRoot)) {
      for (const match of (visitedRoots.add(currentRoot), Array.from(currentRoot.querySelectorAll(selector)))) matches.add(match);
      for (const descendant of Array.from(currentRoot.querySelectorAll("*"))) if (descendant.shadowRoot) pendingRoots.push(descendant.shadowRoot);
    }
  }
  return Array.from(matches);
}
const isResumeLabel = label => /\b(?:resume|r\u00e9sum\u00e9|cv)\b/i.test(label) && !/cover\s*letter|additional\s*document/i.test(label);
export function findSuccessFactorsUI5ResumeSurface(root = document) {
  const surfaces = [];
  for (const collection of querySelectorAllDeep(root, UPLOAD_COLLECTION_SELECTOR).filter(isComposedVisible)) {
    const formGroup = findComposedAncestorByTag(collection, FORM_GROUP_TAG);
    const formItem = findComposedAncestorByTag(collection, FORM_ITEM_TAG);
    if (!formGroup || !formItem) continue;
    let label = collection.getAttribute("aria-label") || "";
    if (!label) for (let sibling = formItem.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
      const siblingText = sibling.textContent?.trim() || "";
      if (siblingText) {
        label = siblingText;
        break;
      }
    }
    if (!isResumeLabel(label)) continue;
    const fileInputs = querySelectorAllDeep(collection, 'input[type="file"]').filter(input => isComposedVisible(input) && !input.disabled && !input.matches?.(":disabled"));
    if (!(fileInputs.length > 1)) surfaces.push({
      collection,
      group: formGroup,
      input: fileInputs[0] || null
    });
  }
  return surfaces.length === 1 ? surfaces[0] : null;
}
export function hasSuccessFactorsUI5ResumeReceipt(surface) {
  const hasUploadedItem = querySelectorAllDeep(surface.collection, UPLOAD_COLLECTION_ITEM_SELECTOR).some(item => isComposedVisible(item) && !/error|uploading/i.test(item.getAttribute("upload-state") || "") && !!(item.getAttribute("file-name") || item.getAttribute("filename") || item.textContent?.trim()));
  if (!hasUploadedItem) return false;
  const nextButtons = querySelectorAllDeep(surface.collection.ownerDocument, "button, ui5-button-xweb-dynamic-content").filter(button => (!findComposedAncestorByTag(button, "UI5-BUTTON-XWEB-DYNAMIC-CONTENT") || findComposedAncestorByTag(button, "UI5-BUTTON-XWEB-DYNAMIC-CONTENT") === button) && isComposedVisible(button) && /^next$/i.test((button.getAttribute("aria-label") || button.textContent || "").trim()));
  return nextButtons.length === 1 && !nextButtons[0].disabled && !nextButtons[0].hasAttribute("disabled") && nextButtons[0].getAttribute("aria-disabled") !== "true";
}
