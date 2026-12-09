import { sections } from "./rules-contract";
function normalizeText(value) {
  return String(value ?? "").trim().toLowerCase();
}
function matchesSectionKeyword(descriptor, keyword) {
  const normalizedKeyword = normalizeText(keyword);
  return [descriptor.id, descriptor.className, descriptor.text, descriptor.sectionId, descriptor.sectionClassName].some(attribute => normalizeText(attribute).includes(normalizedKeyword));
}
export function chooseGreenhouseAddAnotherButton(candidates, sectionKeyword) {
  return candidates.length === 0 ? null : candidates.find(candidate => matchesSectionKeyword(candidate, sectionKeyword)) ?? candidates[0];
}
export function describeGreenhouseAddAnotherButton(element) {
  const button = element;
  const section = button.closest(sections.addAnotherContainer());
  return {
    element,
    id: button.id || null,
    className: typeof button.className === "string" ? button.className : null,
    text: button.textContent?.trim() || null,
    sectionId: section?.id || null,
    sectionClassName: section?.className || null
  };
}
