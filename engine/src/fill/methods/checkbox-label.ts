function getVisibleText(target) {
  const element = target;
  if (!element) return "";
  const fullText = (element.innerText || element.textContent || "").trim();
  if (!element.querySelector?.('[aria-hidden="true"]')) return fullText;
  const view = element.ownerDocument?.defaultView;
  const isHidden = targetElement => {
    const style = view?.getComputedStyle?.(targetElement);
    return targetElement.hasAttribute?.("hidden") || targetElement.getAttribute?.("aria-hidden") === "true" || style?.display === "none" || style?.visibility === "hidden" || style?.visibility === "collapse";
  };
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) if (isHidden(ancestor)) return fullText;
  const collectVisibleText = node => {
    if (node.nodeType === 3) return node.textContent || "";
    if (node.nodeType !== 1) return "";
    const nodeElement = node;
    if (isHidden(nodeElement)) return "";
    if (nodeElement.tagName === "BR") return " ";
    const childrenText = Array.from(nodeElement.childNodes).map(collectVisibleText).join("");
    const display = view?.getComputedStyle?.(nodeElement).display;
    return display && !display.startsWith("inline") && display !== "contents" ? ` ${childrenText} ` : childrenText;
  };
  return collectVisibleText(element).replace(/\s+/g, " ").trim();
}
function findLabelForInput(input) {
  if (input.labels != null) return input.labels[0] ?? null;
  if (!input.id || typeof document === "undefined") return null;
  const escapedId = input.id.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  try {
    const root = typeof input.getRootNode === "function" ? input.getRootNode() : input.ownerDocument ?? document;
    return root.querySelector(`label[for="${escapedId}"]`);
  } catch {
    return null;
  }
}
export function getRadioCheckText(input) {
  const root = typeof input.getRootNode === "function" ? input.getRootNode() : input.ownerDocument;
  const labelledByIds = input.getAttribute?.("aria-labelledby")?.trim().split(/\s+/) ?? [];
  const labelledByText = labelledByIds.map(id => getVisibleText(root?.getElementById?.(id))).filter(Boolean).join(" ");
  if (labelledByText) return labelledByText;
  const ariaLabel = input.getAttribute?.("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;
  const parent = input.parentElement ?? input.parentNode;
  const grandparent = parent?.parentElement ?? input.parentNode?.parentNode;
  const labelsText = Array.from(input.labels ?? []).map(getVisibleText).filter(Boolean).join(" ");
  if (labelsText) return labelsText;
  const candidates = [typeof input.closest === "function" ? input.closest("label") : null, findLabelForInput(input), parent, parent?.nextElementSibling, parent?.previousElementSibling, grandparent];
  for (const candidate of candidates) {
    const candidateText = getVisibleText(candidate);
    if (candidateText) return candidateText;
  }
  return "";
}
export function normalizeRadioCheckText(text) {
  return text.toLowerCase().replace(/\*/g, "").replace(/\s+/g, " ").trim();
}
