var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isHrmdirectReferenceSection",
    () => isHrmdirectReferenceSection
  ),
  parcelHelpers.export(exports, "isHrmdirectReferenceRule", () => isHrmdirectReferenceRule),
  parcelHelpers.export(
    exports,
    "isInsideHrmdirectReferenceSection",
    () => isInsideHrmdirectReferenceSection
  ),
  parcelHelpers.export(exports, "markHrmdirectReferenceRule", () => markHrmdirectReferenceRule);
let REFERENCE_SECTION_TITLE_REGEX = /^(?:(?:professional|personal|employment)\s+)?references?(?:\s+(?:contact|contacts|details|information))?\s*[:*]?$/i;
function isHrmdirectReferenceSection(section) {
  return "function" == typeof section.querySelectorAll
    && Array.from(section.querySelectorAll(".section-title, .section-header, legend, h1, h2, h3, h4, h5, h6"))
      .some(heading => {
        let headingSection = heading.closest?.(".section-container, fieldset");
        return (!headingSection || headingSection === section)
          && REFERENCE_SECTION_TITLE_REGEX.test((heading.textContent || "").trim())
      })
}
function isHrmdirectReferenceRule(rule) {
  return /^reference\s+(?!(?:number|id)\b)/i.test(rule.label.trim())
}
function isInsideHrmdirectReferenceSection(input) {
  let section = input?.closest?.(".section-container, fieldset");
  for (; section;) {
    if (isHrmdirectReferenceSection(section)) return true;
    section = section.parentElement?.closest(".section-container, fieldset")
  }
  return false
}
function markHrmdirectReferenceRule(rule) {
  let input = rule.$input;
  return isInsideHrmdirectReferenceSection(input) || isHrmdirectReferenceRule(rule)
    ? {
      ...rule,
      label: /^reference\s+/i.test(rule.label) ? rule.label : `Reference ${rule.label}`,
      description: "This is a third-party reference's information, not the candidate's identity. Leave empty when no explicitly provided reference data is available; never reuse candidate name, email, phone or employer."
    }
    : rule
}
