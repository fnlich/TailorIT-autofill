function normalizeControlText(text) {
  return text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}
export function getIcimsControlLabel(control) {
  const inputControl = control;
  return normalizeControlText((control.tagName === "INPUT" ? inputControl.value : control.textContent) || control.getAttribute("aria-label") || "");
}
export function isIcimsNonForwardControl(control) {
  const buttonControl = control;
  const controlId = control.id || "";
  const controlName = buttonControl.name || control.getAttribute("name") || "";
  if (buttonControl.type === "reset" || control.hasAttribute?.("data-group-loop")) return true;
  for (const identifier of [controlId, controlName]) if (/^icims_gs[di]_/i.test(identifier) || /(?:^|[_-])(?:save|cancel|back|prev|previous|withdraw|delete|remove|reset)(?:[_-]|$)/i.test(identifier) || /^(?:finishlater|savedraft|savelater|saveandreturnlater|cancel|back|previous|withdraw|delete|remove|reset|upload)(?:button)?$/i.test(identifier)) return true;
  if (/group[-_]?loop[-_]?(?:add|remove)|upload/i.test(`${controlId} ${control.className || ""}`)) return true;
  const labels = [getIcimsControlLabel(control), normalizeControlText(control.getAttribute("aria-label") || "")];
  return labels.some(label => label.split(/\s*[|/\n]\s*/).some(labelPart => /^(?:finish\s+later|return\s+later|save\b(?!\s+(?:and|&)\s+(?:continue|next|proceed)\b)|cancel|(?:go\s+)?back|previous|withdraw|delete|remove|add\s+(?:more|another)|show\s+(?:more|less)|upload|edit|reset|terminer\s+plus\s+tard|enregistrer\b(?!\s+et\s+continuer\b)|annuler|retour|precedent|guardar\b(?!\s+y\s+continuar\b)|cancelar|atras|anterior|volver|supprimer)\b/.test(labelPart)));
}
export function hasIcimsForwardControlIntent(control) {
  if (isIcimsNonForwardControl(control)) return false;
  const buttonControl = control;
  return !!/^(?:cp|quesp|eeop)_form_submit_i$/.test(control.id || "") || control.id === "enterEmailSubmitButton" || buttonControl.name === "icims_submit" || getIcimsControlLabel(control).split(/\s*[|/\n]\s*/).some(labelPart => /^(?:next|continue|proceed|save\s+(?:and|&)\s+(?:continue|next)|apply(?: now)?|submit(?:\s+(?:profile|application))?|complete this application step)$/.test(labelPart));
}
