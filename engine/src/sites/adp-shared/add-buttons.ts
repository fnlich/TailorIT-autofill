import { getFirstOrderedNode } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { getAdpAddButtonSelectors, getAdpAddButtonBuiltinSelectors } from "./add-button-rules";
function resolveAdpElement(selector, builtinSelector, contextNode?, requireClickable = false) {
  const resolveNode = xpath => {
    const node = getFirstOrderedNode(xpath, contextNode ?? undefined) as HTMLElement;
    if (!node) return null;
    if (node.nodeType !== 1 || requireClickable && typeof node.click !== "function") throw TypeError("ADP selector did not resolve to a usable element");
    return node;
  };
  try {
    return resolveNode(selector);
  } catch {
    try {
      return resolveNode(builtinSelector);
    } catch {
      return null;
    }
  }
}
export async function preclickAddButtons() {
  const selectors = getAdpAddButtonSelectors();
  const builtinSelectors = getAdpAddButtonBuiltinSelectors();
  const clearProfileButton = resolveAdpElement(selectors.clearProfile, builtinSelectors.clearProfile, null, true) as HTMLButtonElement;
  if (clearProfileButton) clearProfileButton.click();
  const educationSection = resolveAdpElement(selectors.educationSection, builtinSelectors.educationSection);
  const addEducationButton = resolveAdpElement(selectors.addEducation, builtinSelectors.addEducation, educationSection, true) as HTMLButtonElement;
  if (addEducationButton) {
    addEducationButton.click();
    await delay(100);
  }
  const experienceSection = resolveAdpElement(selectors.experienceSection, builtinSelectors.experienceSection);
  const addExperienceButton = resolveAdpElement(selectors.addExperience, builtinSelectors.addExperience, experienceSection, true) as HTMLButtonElement;
  if (addExperienceButton) {
    addExperienceButton.click();
    await delay(100);
  }
}
