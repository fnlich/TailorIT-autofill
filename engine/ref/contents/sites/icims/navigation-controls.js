var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function normalizeControlText(text) {
  return text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toLowerCase()
}
function getIcimsControlLabel(control) {
  let inputControl = control;
  return normalizeControlText(("INPUT" === control.tagName ? inputControl.value : control.textContent) || control.getAttribute("aria-label") || "")
}
function isIcimsNonForwardControl(control) {
  let buttonControl = control,
    controlId = control.id || "",
    controlName = buttonControl.name || control.getAttribute("name") || "";
  if ("reset" === buttonControl.type || control.hasAttribute?.("data-group-loop")) return true;
  for (let identifier of [controlId, controlName])
    if (/^icims_gs[di]_/i.test(identifier)
      || /(?:^|[_-])(?:save|cancel|back|prev|previous|withdraw|delete|remove|reset)(?:[_-]|$)/i.test(identifier)
      || /^(?:finishlater|savedraft|savelater|saveandreturnlater|cancel|back|previous|withdraw|delete|remove|reset|upload)(?:button)?$/i.test(identifier))
      return true;
  if (/group[-_]?loop[-_]?(?:add|remove)|upload/i.test(`${controlId} ${control.className || ""}`)) return true;
  let labels = [getIcimsControlLabel(control), normalizeControlText(control.getAttribute("aria-label") || "")];
  return labels.some(label => label.split(/\s*[|/\n]\s*/)
    .some(labelPart => /^(?:finish\s+later|return\s+later|save\b(?!\s+(?:and|&)\s+(?:continue|next|proceed)\b)|cancel|(?:go\s+)?back|previous|withdraw|delete|remove|add\s+(?:more|another)|show\s+(?:more|less)|upload|edit|reset|terminer\s+plus\s+tard|enregistrer\b(?!\s+et\s+continuer\b)|annuler|retour|precedent|guardar\b(?!\s+y\s+continuar\b)|cancelar|atras|anterior|volver|supprimer)\b/.test(labelPart)))
}
function hasIcimsForwardControlIntent(control) {
  if (isIcimsNonForwardControl(control)) return false;
  let buttonControl = control;
  return !!/^(?:cp|quesp|eeop)_form_submit_i$/.test(control.id || "")
    || "enterEmailSubmitButton" === control.id
    || "icims_submit" === buttonControl.name
    || getIcimsControlLabel(control)
      .split(/\s*[|/\n]\s*/)
      .some(labelPart => /^(?:next|continue|proceed|save\s+(?:and|&)\s+(?:continue|next)|apply(?: now)?|submit(?:\s+(?:profile|application))?|complete this application step)$/.test(labelPart))
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getIcimsControlLabel", () => getIcimsControlLabel),
  parcelHelpers.export(exports, "isIcimsNonForwardControl", () => isIcimsNonForwardControl),
  parcelHelpers.export(
    exports,
    "hasIcimsForwardControlIntent",
    () => hasIcimsForwardControlIntent
  )
