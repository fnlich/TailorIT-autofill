var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "prepareWorkdayWebsiteField", () => prepareWorkdayWebsiteField);
var _observer = require("~contents/methods/observer"),
  _rulesContract = require("./rules-contract");
let WEBSITES_SECTION_SELECTOR = '[data-automation-id="websitesSection"], [aria-labelledby="Websites-section"], [aria-labelledby="Website-section"]',
  WEBSITE_INPUT_SELECTOR = 'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"])',
  expandedWebsiteSections = new WeakSet;
async function prepareWorkdayWebsiteField(root, profile) {
  let personalInfo = profile?.personalInfo,
    websiteUrl = personalInfo?.personal_site_link || personalInfo?.personal_site;
  if ("string" != typeof websiteUrl || !websiteUrl.trim()) return false;
  try {
    if (!["http:", "https:"].includes(new URL(websiteUrl.trim()).protocol)) return false
  } catch {
    return false
  }
  let websitesSection = Array.from(root.querySelectorAll(WEBSITES_SECTION_SELECTOR))
    .find(section => section.getClientRects().length > 0);
  if (!websitesSection
    || websitesSection.querySelector(WEBSITE_INPUT_SELECTOR)
    || expandedWebsiteSections.has(websitesSection)) return false;
  let addButton = Array.from(websitesSection.querySelectorAll("button"))
    .find(button => !button.disabled
      && button.getClientRects().length > 0
      && (0, _rulesContract.pageText).websiteAddButtonLabelPattern()
        .test((button.getAttribute("aria-label") || button.textContent || "").trim()));
  return !!addButton
    && (expandedWebsiteSections.add(websitesSection),
      addButton.click(),
      await (0, _observer.waitForCondition)(() => !!websitesSection.querySelector(WEBSITE_INPUT_SELECTOR), {
        timeout: 1500,
        interval: (0, _rulesContract.pageShell).websiteAddWaitPollIntervalMs(),
        observeTarget: websitesSection
      }))
}
