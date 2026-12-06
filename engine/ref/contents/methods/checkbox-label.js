var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function getVisibleText(target) {
  let element = target;
  if (!element) return "";
  let fullText = (element.innerText || element.textContent || "").trim();
  if (!element.querySelector?.('[aria-hidden="true"]')) return fullText;
  let view = element.ownerDocument?.defaultView,
    isHidden = targetElement => {
      let style = view?.getComputedStyle?.(targetElement);
      return targetElement.hasAttribute?.("hidden")
        || targetElement.getAttribute?.("aria-hidden") === "true"
        || style?.display === "none"
        || style?.visibility === "hidden"
        || style?.visibility === "collapse"
    };
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement)
    if (isHidden(ancestor)) return fullText;
  let collectVisibleText = node => {
    if (3 === node.nodeType) return node.textContent || "";
    if (1 !== node.nodeType) return "";
    let nodeElement = node;
    if (isHidden(nodeElement)) return "";
    if ("BR" === nodeElement.tagName) return " ";
    let childrenText = Array.from(nodeElement.childNodes).map(collectVisibleText).join(""),
      display = view?.getComputedStyle?.(nodeElement).display;
    return display && !display.startsWith("inline") && "contents" !== display ? ` ${childrenText} ` : childrenText
  };
  return collectVisibleText(element).replace(/\s+/g, " ").trim()
}
function findLabelForInput(input) {
  if (null != input.labels) return input.labels[0] ?? null;
  if (!input.id || "undefined" == typeof document) return null;
  let escapedId = input.id.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  try {
    let root = "function" == typeof input.getRootNode ? input.getRootNode() : input.ownerDocument ?? document;
    return root.querySelector(`label[for="${escapedId}"]`)
  } catch {
    return null
  }
}
function getRadioCheckText(input) {
  let root = "function" == typeof input.getRootNode ? input.getRootNode() : input.ownerDocument,
    labelledByIds = input.getAttribute?.("aria-labelledby")?.trim().split(/\s+/) ?? [],
    labelledByText = labelledByIds.map(id => getVisibleText(root?.getElementById?.(id))).filter(Boolean).join(" ");
  if (labelledByText) return labelledByText;
  let ariaLabel = input.getAttribute?.("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;
  let parent = input.parentElement ?? input.parentNode,
    grandparent = parent?.parentElement ?? input.parentNode?.parentNode,
    labelsText = Array.from(input.labels ?? []).map(getVisibleText).filter(Boolean).join(" ");
  if (labelsText) return labelsText;
  let candidates = [
    "function" == typeof input.closest ? input.closest("label") : null,
    findLabelForInput(input),
    parent,
    parent?.nextElementSibling,
    parent?.previousElementSibling,
    grandparent
  ];
  for (let candidate of candidates) {
    let candidateText = getVisibleText(candidate);
    if (candidateText) return candidateText
  }
  return ""
}
function normalizeRadioCheckText(text) {
  return text.toLowerCase().replace(/\*/g, "").replace(/\s+/g, " ").trim()
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getRadioCheckText", () => getRadioCheckText),
  parcelHelpers.export(exports, "normalizeRadioCheckText", () => normalizeRadioCheckText)
