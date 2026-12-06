var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "chooseGreenhouseAddAnotherButton",
    () => chooseGreenhouseAddAnotherButton
  ),
  parcelHelpers.export(
    exports,
    "describeGreenhouseAddAnotherButton",
    () => describeGreenhouseAddAnotherButton
  );
var _rulesContract = require("./rules-contract");
function normalizeText(value) {
  return String(value ?? "").trim().toLowerCase()
}
function matchesSectionKeyword(descriptor, keyword) {
  let normalizedKeyword = normalizeText(keyword);
  return [
    descriptor.id,
    descriptor.className,
    descriptor.text,
    descriptor.sectionId,
    descriptor.sectionClassName
  ].some(attribute => normalizeText(attribute).includes(normalizedKeyword))
}
function chooseGreenhouseAddAnotherButton(candidates, sectionKeyword) {
  return 0 === candidates.length
    ? null
    : candidates.find(candidate => matchesSectionKeyword(candidate, sectionKeyword)) ?? candidates[0]
}
function describeGreenhouseAddAnotherButton(element) {
  let button = element,
    section = button.closest((0, _rulesContract.sections).addAnotherContainer());
  return {
    element: element,
    id: button.id || null,
    className: "string" == typeof button.className ? button.className : null,
    text: button.textContent?.trim() || null,
    sectionId: section?.id || null,
    sectionClassName: section?.className || null
  }
}
