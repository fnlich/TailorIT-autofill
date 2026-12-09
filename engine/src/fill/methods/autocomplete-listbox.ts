function normalizeLabel(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase();
}
function isVisibleListbox(listbox) {
  if (!listbox?.isConnected || listbox.getAttribute("role") !== "listbox") return false;
  for (let ancestor = listbox; ancestor; ancestor = ancestor.parentElement) {
    if (ancestor.getAttribute("inert") != null || ancestor.hidden || ancestor.getAttribute("aria-hidden") === "true" || ancestor.getAttribute("aria-disabled") === "true") return false;
    const view = ancestor.ownerDocument?.defaultView;
    if (view) {
      const computedStyle = view.getComputedStyle(ancestor);
      if (computedStyle.display === "none" || computedStyle.visibility === "hidden" || computedStyle.visibility === "collapse") return false;
    }
  }
  return true;
}
export function findAutocompleteListbox(input, ownerDocument, searchRoot) {
  const controlledIds = [input.getAttribute("aria-controls"), input.getAttribute("aria-owns")].filter(Boolean).join(" ");
  if (controlledIds) {
    const controlledListboxes = Array.from(new Set(controlledIds.trim().split(/\s+/))).map(id => ownerDocument.getElementById(id)).filter(element => !!element && element.getAttribute("role") === "listbox");
    if (controlledListboxes.length > 1) return null;
    const controlledListbox = controlledListboxes.length === 1 ? controlledListboxes[0] : null;
    if (isVisibleListbox(controlledListbox)) return controlledListbox;
    if (controlledListboxes.length) return null;
  }
  if (!searchRoot) return null;
  const inputLabel = normalizeLabel(input.getAttribute("aria-label") ?? "");
  if (!inputLabel) return null;
  const labelledListboxes = Array.from(searchRoot.querySelectorAll('[role="listbox"]')).filter(listbox => isVisibleListbox(listbox) && normalizeLabel(listbox.getAttribute("aria-label") ?? "") === inputLabel);
  return labelledListboxes.length === 1 ? labelledListboxes[0] : null;
}
