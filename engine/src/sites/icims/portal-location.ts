import { STATE_MAP } from "../../constants/general";
import { SCOPE_ICIMS_PORTAL_LOCATION_LABEL_SCHOOL_LABELS } from "../../constants/sites/icims";
export function scopeIcimsPortalLocationLabel(label, element) {
  const employmentMatch = /^icims_f_(?:Emp(City|State|Country)|JobTitle)(\d+)$/i.exec(element.id);
  if (employmentMatch) return `Employment ${employmentMatch[2]} - ${label}`;
  const schoolMatch = /^icims_f_(HS|College|Grad|Business|Other)(City|State|Country)$/i.exec(element.id);
  if (schoolMatch) {
    return `${SCOPE_ICIMS_PORTAL_LOCATION_LABEL_SCHOOL_LABELS[schoolMatch[1].toLowerCase()]} - ${label}`;
  }
  return label;
}
export function normalizeIcimsStateOption(select, value) {
  if (!/(?:State|Province)(?:\d+)?(?:_(?:no)?sync)?$/i.test(select.id)) return value;
  const stateEntry = Object.entries(STATE_MAP).find(([abbreviation, stateName]) => abbreviation.toLowerCase() === value.trim().toLowerCase() || stateName.toLowerCase() === value.trim().toLowerCase());
  if (!stateEntry) return value;
  for (const candidate of [value, ...stateEntry]) if (Array.from(select.options).some(option => !option.disabled && [option.text, option.value, option.title].includes(candidate))) return candidate;
  return value;
}
export function reconcileIcimsNativeSelectProgress(rules, progressTracker) {
  for (const rule of rules) {
    if (rule.children) reconcileIcimsNativeSelectProgress(rule.children, progressTracker);
    const select = rule.$input;
    if (!(select instanceof HTMLSelectElement) || select.disabled || !select.isConnected || select.offsetParent === null) continue;
    const selectedOptions = Array.from(select.selectedOptions);
    if (!selectedOptions.length || selectedOptions.every(option => !option.value.trim() || /make a selection|please select|select an? /i.test(option.text)) || select.validity.valid === false) progressTracker.updateMissedProgress(rule.label);
  }
}
