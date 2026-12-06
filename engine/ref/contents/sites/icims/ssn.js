var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "ICIMS_SSN_LABEL", () => ICIMS_SSN_LABEL),
  parcelHelpers.export(exports, "getIcimsSsnGroups", () => getIcimsSsnGroups),
  parcelHelpers.export(exports, "excludeIcimsSsnRules", () => excludeIcimsSsnRules),
  parcelHelpers.export(exports, "hasIcimsSsnValue", () => hasIcimsSsnValue),
  parcelHelpers.export(exports, "fillIcimsSsn", () => fillIcimsSsn),
  parcelHelpers.export(exports, "watchIcimsSsnProgress", () => watchIcimsSsnProgress);
var _explicitSsn = require("~contents/shared/explicit-ssn");
let ICIMS_SSN_PART_LENGTHS = [3, 2, 4],
  ICIMS_SSN_LABEL = "Social Security Number (SSN)";
function getIcimsSsnGroups(root = document) {
  return Array
    .from(root.querySelectorAll(".iCIMS_TableRow"))
    .map(row => ICIMS_SSN_PART_LENGTHS.map((_length, partIndex) => Array.from(row.querySelectorAll(`.iCIMS_SSN${partIndex + 1} input`))
      .filter(input => input.closest(".iCIMS_TableRow") === row)))
    .filter(partInputs => partInputs.every((inputs, partIndex) => 1 === inputs.length && inputs[0].maxLength === ICIMS_SSN_PART_LENGTHS[partIndex]))
    .map(partInputs => partInputs.map(inputs => inputs[0]))
    .filter(group => group.every(input => input.isConnected
      && input.getClientRects().length > 0
      && !input.disabled
      && "hidden" !== getComputedStyle(input).visibility))
}
function excludeIcimsSsnRules(rules) {
  return rules.flatMap(rule => {
    if (rule.$input instanceof HTMLElement && rule.$input.closest(".iCIMS_SSN1, .iCIMS_SSN2, .iCIMS_SSN3"))
      return [];
    if ("children" in rule && Array.isArray(rule.children)) {
      let children = excludeIcimsSsnRules(rule.children);
      return children.length ? [{ ...rule, children: children }] : []
    }
    return [rule]
  })
}
function hasIcimsSsnValue(group) {
  return 3 === group.length
    && group.every((input, partIndex) => input.isConnected
      && input.validity.valid
      && RegExp(`^\\d{${ICIMS_SSN_PART_LENGTHS[partIndex]}}$`).test(input.value))
}
function fillIcimsSsn(group, answer) {
  let ssn = (0, _explicitSsn.readExplicitSsn)(answer);
  if (!ssn || 3 !== group.length) return hasIcimsSsnValue(group);
  let ssnParts = [ssn.slice(0, 3), ssn.slice(3, 5), ssn.slice(5)];
  if (group.some((input, partIndex) => input.readOnly || input.disabled || input.value && input.value !== ssnParts[partIndex])) return hasIcimsSsnValue(group);
  for (let[partIndex, input]of group.entries())
    if (!input.value)
      for (let eventName of (Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")?.set?.call(
        input,
        ssnParts[partIndex]
      ),
        ["input", "change", "keyup", "blur"]))
        input.dispatchEvent(new Event(eventName, { bubbles: true }));
  return hasIcimsSsnValue(group)
}
function watchIcimsSsnProgress(groups, onProgress) {
  let abortController = new AbortController;
  return groups.forEach((group, groupIndex) => {
    let label = groupIndex ? `${ICIMS_SSN_LABEL} (${groupIndex + 1})` : ICIMS_SSN_LABEL,
      reportProgress = () => onProgress(label, hasIcimsSsnValue(group));
    group.forEach(input => {
      input.addEventListener("input", reportProgress, { signal: abortController.signal }),
        input.addEventListener("change", reportProgress, { signal: abortController.signal })
    }),
      reportProgress()
  }),
    () => abortController.abort()
}
