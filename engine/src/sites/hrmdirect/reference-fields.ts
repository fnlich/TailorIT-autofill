import { REFERENCE_SECTION_TITLE_REGEX } from "../../constants/sites/hrmdirect";
export function isHrmdirectReferenceSection(section) {
  return typeof section.querySelectorAll === "function" && Array.from(section.querySelectorAll(".section-title, .section-header, legend, h1, h2, h3, h4, h5, h6")).some(heading => {
    const headingSection = heading.closest?.(".section-container, fieldset");
    return (!headingSection || headingSection === section) && REFERENCE_SECTION_TITLE_REGEX.test((heading.textContent || "").trim());
  });
}
export function isHrmdirectReferenceRule(rule) {
  return /^reference\s+(?!(?:number|id)\b)/i.test(rule.label.trim());
}
export function isInsideHrmdirectReferenceSection(input) {
  let section = input?.closest?.(".section-container, fieldset");
  while (section) {
    if (isHrmdirectReferenceSection(section)) return true;
    section = section.parentElement?.closest(".section-container, fieldset");
  }
  return false;
}
export function markHrmdirectReferenceRule(rule) {
  const input = rule.$input;
  return isInsideHrmdirectReferenceSection(input) || isHrmdirectReferenceRule(rule) ? {
    ...rule,
    label: /^reference\s+/i.test(rule.label) ? rule.label : `Reference ${rule.label}`,
    description: "This is a third-party reference's information, not the candidate's identity. Leave empty when no explicitly provided reference data is available; never reuse candidate name, email, phone or employer."
  } : rule;
}
