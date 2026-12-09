import { waitForCondition } from "../../fill/methods/observer";
import { pageText, pageShell } from "./rules-contract";
import { WEBSITES_SECTION_SELECTOR, WEBSITE_INPUT_SELECTOR } from "../../constants/sites/myworkday";
const expandedWebsiteSections = new WeakSet();
export async function prepareWorkdayWebsiteField(root, profile) {
  const personalInfo = profile?.personalInfo;
  const websiteUrl = personalInfo?.personal_site_link || personalInfo?.personal_site;
  if (typeof websiteUrl !== "string" || !websiteUrl.trim()) return false;
  try {
    if (!["http:", "https:"].includes(new URL(websiteUrl.trim()).protocol)) return false;
  } catch {
    return false;
  }
  const websitesSection = Array.from(root.querySelectorAll(WEBSITES_SECTION_SELECTOR)).find(section => section.getClientRects().length > 0);
  if (!websitesSection || websitesSection.querySelector(WEBSITE_INPUT_SELECTOR) || expandedWebsiteSections.has(websitesSection)) return false;
  const addButton = Array.from(websitesSection.querySelectorAll("button")).find(button => !button.disabled && button.getClientRects().length > 0 && pageText.websiteAddButtonLabelPattern().test((button.getAttribute("aria-label") || button.textContent || "").trim()));
  return !!addButton && (expandedWebsiteSections.add(websitesSection), addButton.click(), await waitForCondition(() => !!websitesSection.querySelector(WEBSITE_INPUT_SELECTOR), {
    timeout: 1500,
    interval: pageShell.websiteAddWaitPollIntervalMs(),
    observeTarget: websitesSection
  }));
}
