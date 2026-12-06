var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function normalizeLabel(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase()
}
function isVisibleListbox(listbox) {
  if (!listbox?.isConnected || "listbox" !== listbox.getAttribute("role")) return false;
  for (let ancestor = listbox; ancestor; ancestor = ancestor.parentElement) {
    if (null != ancestor.getAttribute("inert")
      || ancestor.hidden
      || "true" === ancestor.getAttribute("aria-hidden")
      || "true" === ancestor.getAttribute("aria-disabled"))
      return false;
    let view = ancestor.ownerDocument?.defaultView;
    if (view) {
      let computedStyle = view.getComputedStyle(ancestor);
      if ("none" === computedStyle.display || "hidden" === computedStyle.visibility || "collapse" === computedStyle.visibility) return false
    }
  }
  return true
}
function findAutocompleteListbox(input, ownerDocument, searchRoot) {
  let controlledIds = [input.getAttribute("aria-controls"), input.getAttribute("aria-owns")].filter(Boolean).join(" ");
  if (controlledIds) {
    let controlledListboxes = Array
      .from(new Set(controlledIds.trim().split(/\s+/)))
      .map(id => ownerDocument.getElementById(id))
      .filter(element => !!element && "listbox" === element.getAttribute("role"));
    if (controlledListboxes.length > 1) return null;
    let controlledListbox = 1 === controlledListboxes.length ? controlledListboxes[0] : null;
    if (isVisibleListbox(controlledListbox)) return controlledListbox;
    if (controlledListboxes.length) return null
  }
  if (!searchRoot) return null;
  let inputLabel = normalizeLabel(input.getAttribute("aria-label") ?? "");
  if (!inputLabel) return null;
  let labelledListboxes = Array.from(searchRoot.querySelectorAll('[role="listbox"]'))
    .filter(listbox => isVisibleListbox(listbox) && normalizeLabel(listbox.getAttribute("aria-label") ?? "") === inputLabel);
  return 1 === labelledListboxes.length ? labelledListboxes[0] : null
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "findAutocompleteListbox", () => findAutocompleteListbox)
