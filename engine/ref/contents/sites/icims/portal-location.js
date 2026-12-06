var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "scopeIcimsPortalLocationLabel",
    () => scopeIcimsPortalLocationLabel
  ),
  parcelHelpers.export(exports, "normalizeIcimsStateOption", () => normalizeIcimsStateOption),
  parcelHelpers.export(
    exports,
    "reconcileIcimsNativeSelectProgress",
    () => reconcileIcimsNativeSelectProgress
  );
var _constants = require("~constants");
function scopeIcimsPortalLocationLabel(label, element) {
  let employmentMatch = /^icims_f_(?:Emp(City|State|Country)|JobTitle)(\d+)$/i.exec(element.id);
  if (employmentMatch) return`Employment ${employmentMatch[2]} - ${label}`;
  let schoolMatch = /^icims_f_(HS|College|Grad|Business|Other)(City|State|Country)$/i.exec(element.id);
  if (schoolMatch) {
    let schoolLabels = {
      hs: "High School",
      college: "College",
      grad: "Graduate School",
      business: "Business School",
      other: "Other School"
    };
    return`${schoolLabels[schoolMatch[1].toLowerCase()]} - ${label}`
  }
  return label
}
function normalizeIcimsStateOption(select, value) {
  if (!/(?:State|Province)(?:\d+)?(?:_(?:no)?sync)?$/i.test(select.id)) return value;
  let stateEntry = Object.entries(_constants.STATE_MAP)
    .find(([abbreviation, stateName]) => abbreviation.toLowerCase() === value.trim().toLowerCase() || stateName.toLowerCase() === value.trim().toLowerCase());
  if (!stateEntry) return value;
  for (let candidate of [value, ...stateEntry])
    if (Array.from(select.options)
      .some(option => !option.disabled && [option.text, option.value, option.title].includes(candidate)))
      return candidate;
  return value
}
function reconcileIcimsNativeSelectProgress(rules, progressTracker) {
  for (let rule of rules) {
    rule.children && reconcileIcimsNativeSelectProgress(rule.children, progressTracker);
    let select = rule.$input;
    if (!(select instanceof HTMLSelectElement) || select.disabled || !select.isConnected || null === select.offsetParent)
      continue;
    let selectedOptions = Array.from(select.selectedOptions);
    (!selectedOptions.length
        || selectedOptions.every(option => !option.value.trim() || /make a selection|please select|select an? /i.test(option.text))
        || false === select.validity.valid)
      && progressTracker.updateMissedProgress(rule.label)
  }
}
