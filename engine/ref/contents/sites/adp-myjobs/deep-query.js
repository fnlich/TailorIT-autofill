var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function querySelectorDeep(selector, root = document) {
  let rootNode = root,
    directMatch = (HTMLElement, rootNode.querySelector(selector));
  if (directMatch) return directMatch;
  let queue = [],
    enqueueChildren = node => {
      if (node instanceof ShadowRoot) {
        queue.push(...Array.from(node.children));
        return
      }
      node.shadowRoot && queue.push(node.shadowRoot),
        queue.push(...Array.from(node.children))
    };
  for (rootNode instanceof Document
    ? queue.push(...Array.from(rootNode.documentElement.children))
    : rootNode instanceof HTMLElement
      ? (rootNode.shadowRoot && queue.push(rootNode.shadowRoot),
        queue.push(...Array.from(rootNode.children)))
      : rootNode instanceof ShadowRoot && queue.push(...Array.from(rootNode.children)); queue.length;) {
    let current = queue.shift(),
      match = (ShadowRoot, current.querySelector(selector));
    if (match) return match;
    enqueueChildren(current)
  }
  return null
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "querySelectorDeep", () => querySelectorDeep)
