var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "preclickAddButtons", () => preclickAddButtons);
var _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _addButtonRules = require("./add-button-rules");
function resolveAdpElement(selector, builtinSelector, contextNode, requireClickable = false) {
  let resolveNode = xpath => {
    let node = (0, _xpath.getFirstOrderedNode)(xpath, contextNode ?? undefined);
    if (!node) return null;
    if (1 !== node.nodeType || requireClickable && "function" != typeof node.click)
      throw TypeError("ADP selector did not resolve to a usable element");
    return node
  };
  try {
    return resolveNode(selector)
  } catch {
    try {
      return resolveNode(builtinSelector)
    } catch {
      return null
    }
  }
}
async function preclickAddButtons() {
  let selectors = (0, _addButtonRules.getAdpAddButtonSelectors)(),
    builtinSelectors = (0, _addButtonRules.getAdpAddButtonBuiltinSelectors)(),
    clearProfileButton = resolveAdpElement(selectors.clearProfile, builtinSelectors.clearProfile, null, true);
  clearProfileButton && clearProfileButton.click();
  let educationSection = resolveAdpElement(selectors.educationSection, builtinSelectors.educationSection),
    addEducationButton = resolveAdpElement(
      selectors.addEducation,
      builtinSelectors.addEducation,
      educationSection,
      true
    );
  addEducationButton && (addEducationButton.click(), await (0, _delay.delay)(100));
  let experienceSection = resolveAdpElement(selectors.experienceSection, builtinSelectors.experienceSection),
    addExperienceButton = resolveAdpElement(
      selectors.addExperience,
      builtinSelectors.addExperience,
      experienceSection,
      true
    );
  addExperienceButton && (addExperienceButton.click(), await (0, _delay.delay)(100))
}
