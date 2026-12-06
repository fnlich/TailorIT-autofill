var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getAdpAddButtonSelectors", () => getAdpAddButtonSelectors),
  parcelHelpers.export(
    exports,
    "getAdpAddButtonBuiltinSelectors",
    () => getAdpAddButtonBuiltinSelectors
  );
var _siteRulesSession = require("~contents/shared/site-rules-session"),
  _siteAccessors = require("~core/site-rules/site-accessors"),
  _adpRecruitingJson = require("~remote-rules/sites/adp-recruiting.json"),
  _adpRecruitingJsonDefault = parcelHelpers.interopDefault(_adpRecruitingJson),
  _adpWorkforcenowJson = require("~remote-rules/sites/adp-workforcenow.json"),
  _adpWorkforcenowJsonDefault = parcelHelpers.interopDefault(_adpWorkforcenowJson);
let createAdpRuleAccessors = (siteKey, builtinRules) => (0, _siteAccessors.createSiteRuleAccessors)({
    siteKey: siteKey,
    builtin: builtinRules,
    getSnapshotRules: () => {
      let snapshot = (0, _siteRulesSession.getCurrentSiteRulesSnapshot)();
      return snapshot?.siteKey === siteKey ? snapshot.rules : null
    }
  }),
  recruitingAccessors = createAdpRuleAccessors("adp-recruiting", _adpRecruitingJsonDefault.default),
  workforcenowAccessors = createAdpRuleAccessors("adp-workforcenow", _adpWorkforcenowJsonDefault.default);
function getAdpAddButtonSelectors() {
  let snapshot = (0, _siteRulesSession.getCurrentSiteRulesSnapshot)(),
    accessors = snapshot?.siteKey === "adp-recruiting" ? recruitingAccessors : workforcenowAccessors;
  return {
    clearProfile: accessors.xpath("CLEAR_PROFILE_XP"),
    educationSection: accessors.xpath("EDUCATION_SECTION_XP"),
    addEducation: accessors.xpath("ADD_EDUCATION_XP"),
    experienceSection: accessors.xpath("EXPERIENCE_SECTION_XP"),
    addExperience: accessors.xpath("ADD_EXPERIENCE_XP")
  }
}
function getAdpAddButtonBuiltinSelectors() {
  let snapshot = (0, _siteRulesSession.getCurrentSiteRulesSnapshot)(),
    builtinRules = snapshot?.siteKey === "adp-recruiting" ? _adpRecruitingJsonDefault.default : _adpWorkforcenowJsonDefault.default;
  return {
    clearProfile: builtinRules.selectorTables.CLEAR_PROFILE_XP[0],
    educationSection: builtinRules.selectorTables.EDUCATION_SECTION_XP[0],
    addEducation: builtinRules.selectorTables.ADD_EDUCATION_XP[0],
    experienceSection: builtinRules.selectorTables.EXPERIENCE_SECTION_XP[0],
    addExperience: builtinRules.selectorTables.ADD_EXPERIENCE_XP[0]
  }
}
