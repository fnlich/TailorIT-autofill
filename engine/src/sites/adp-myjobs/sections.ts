import { delay } from "../../utils/delay";
export function getAdpMyJobsEducationSections() {
  const educationContainer = document.querySelector('.page-content-container[aria-label="Education History"]');
  return Array.from(educationContainer?.querySelectorAll("rm-repeating-form sdf-expandable-box") || []);
}
export async function expandAdpMyJobsCollapsedSection(element) {
  const expandableBox = element.closest("sdf-expandable-box");
  const toggleButton = expandableBox?.shadowRoot?.querySelector("button[aria-expanded]");
  if (!toggleButton || toggleButton.getAttribute("aria-expanded") !== "false") return false;
  toggleButton.click();
  for (let attempt = 0; attempt < 10 && (await delay(100), toggleButton.getAttribute("aria-expanded") !== "true"); attempt++);
  return toggleButton.getAttribute("aria-expanded") === "true";
}
