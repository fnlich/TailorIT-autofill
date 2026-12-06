var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getAdpMyJobsEducationSections",
    () => getAdpMyJobsEducationSections
  ),
  parcelHelpers.export(
    exports,
    "expandAdpMyJobsCollapsedSection",
    () => expandAdpMyJobsCollapsedSection
  );
var _delay = require("~utils/delay");
function getAdpMyJobsEducationSections() {
  let educationContainer = document.querySelector('.page-content-container[aria-label="Education History"]');
  return Array.from(educationContainer?.querySelectorAll("rm-repeating-form sdf-expandable-box") || [])
}
async function expandAdpMyJobsCollapsedSection(element) {
  let expandableBox = element.closest("sdf-expandable-box"),
    toggleButton = expandableBox?.shadowRoot?.querySelector("button[aria-expanded]");
  if (!toggleButton || "false" !== toggleButton.getAttribute("aria-expanded")) return false;
  toggleButton.click();
  for (let attempt = 0; attempt < 10 && (await (0, _delay.delay)(100),
    "true" !== toggleButton.getAttribute("aria-expanded")); attempt++)
    ;
  return "true" === toggleButton.getAttribute("aria-expanded")
}
