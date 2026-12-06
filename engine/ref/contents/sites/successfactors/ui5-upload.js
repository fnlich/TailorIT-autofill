var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "findSuccessFactorsUI5ResumeSurface",
    () => findSuccessFactorsUI5ResumeSurface
  ),
  parcelHelpers.export(
    exports,
    "hasSuccessFactorsUI5ResumeReceipt",
    () => hasSuccessFactorsUI5ResumeReceipt
  );
let UPLOAD_COLLECTION_SELECTOR = "ui5-upload-collection-xweb-dynamic-content",
  UPLOAD_COLLECTION_ITEM_SELECTOR = "ui5-upload-collection-item-xweb-dynamic-content",
  FORM_GROUP_TAG = "UI5-FORM-GROUP-XWEB-DYNAMIC-CONTENT",
  FORM_ITEM_TAG = "UI5-FORM-ITEM-XWEB-DYNAMIC-CONTENT";
function getComposedParent(node) {
  return node.parentElement || node.getRootNode?.()?.host || null
}
function findComposedAncestorByTag(node, tagName) {
  for (let current = node; current; current = getComposedParent(current))
    if (current.tagName === tagName) return current;
  return null
}
function isComposedVisible(element) {
  if (false === element.isConnected || element.getClientRects?.().length === 0) return false;
  for (let current = element; current; current = getComposedParent(current)) {
    if (current.getAttribute?.("hidden") != null || current.getAttribute?.("aria-hidden") === "true") return false;
    let style = current.ownerDocument?.defaultView?.getComputedStyle(current);
    if (style?.display === "none" || style?.visibility === "hidden") return false
  }
  return true
}
function querySelectorAllDeep(root, selector) {
  let pendingRoots = [root],
    visitedRoots = new Set,
    matches = new Set;
  for (let i = 0; i < pendingRoots.length; i++) {
    let currentRoot = pendingRoots[i];
    if (!visitedRoots.has(currentRoot)) {
      for (let match of (visitedRoots.add(currentRoot),
        Array.from(currentRoot.querySelectorAll(selector))))
        matches.add(match);
      for (let descendant of Array.from(currentRoot.querySelectorAll("*")))
        descendant.shadowRoot && pendingRoots.push(descendant.shadowRoot)
    }
  }
  return Array.from(matches)
}
let isResumeLabel = label => /\b(?:resume|r\u00e9sum\u00e9|cv)\b/i.test(label) && !/cover\s*letter|additional\s*document/i.test(label);
function findSuccessFactorsUI5ResumeSurface(root = document) {
  let surfaces = [];
  for (let collection of querySelectorAllDeep(root, UPLOAD_COLLECTION_SELECTOR).filter(isComposedVisible)) {
    let formGroup = findComposedAncestorByTag(collection, FORM_GROUP_TAG),
      formItem = findComposedAncestorByTag(collection, FORM_ITEM_TAG);
    if (!formGroup || !formItem) continue;
    let label = collection.getAttribute("aria-label") || "";
    if (!label)
      for (let sibling = formItem.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
        let siblingText = sibling.textContent?.trim() || "";
        if (siblingText) {
          label = siblingText;
          break
        }
      }
    if (!isResumeLabel(label)) continue;
    let fileInputs = querySelectorAllDeep(collection, 'input[type="file"]')
      .filter(input => isComposedVisible(input) && !input.disabled && !input.matches?.(":disabled"));
    fileInputs.length > 1 || surfaces.push({ collection: collection, group: formGroup, input: fileInputs[0] || null })
  }
  return 1 === surfaces.length ? surfaces[0] : null
}
function hasSuccessFactorsUI5ResumeReceipt(surface) {
  let hasUploadedItem = querySelectorAllDeep(surface.collection, UPLOAD_COLLECTION_ITEM_SELECTOR)
    .some(item => isComposedVisible(item)
      && !/error|uploading/i.test(item.getAttribute("upload-state") || "")
      && !!(item.getAttribute("file-name") || item.getAttribute("filename") || item.textContent?.trim()));
  if (!hasUploadedItem) return false;
  let nextButtons = querySelectorAllDeep(
      surface.collection.ownerDocument,
      "button, ui5-button-xweb-dynamic-content"
    )
    .filter(button => (!findComposedAncestorByTag(button, "UI5-BUTTON-XWEB-DYNAMIC-CONTENT")
        || findComposedAncestorByTag(button, "UI5-BUTTON-XWEB-DYNAMIC-CONTENT") === button)
      && isComposedVisible(button)
      && /^next$/i.test((button.getAttribute("aria-label") || button.textContent || "").trim()));
  return 1 === nextButtons.length
    && !nextButtons[0].disabled
    && !nextButtons[0].hasAttribute("disabled")
    && "true" !== nextButtons[0].getAttribute("aria-disabled")
}
