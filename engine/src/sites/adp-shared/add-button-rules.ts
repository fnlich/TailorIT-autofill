import { getCurrentSiteRulesSnapshot } from "../../fill/shared/site-rules-session";
import { createSiteRuleAccessors } from "../../core/site-rules/site-accessors";
import adpRecruitingJson from "../../constants/site-rules/adp-recruiting.json";
import adpWorkforcenowJson from "../../constants/site-rules/adp-workforcenow.json";
const createAdpRuleAccessors = (siteKey, builtinRules) => createSiteRuleAccessors({
  siteKey,
  builtin: builtinRules,
  getSnapshotRules: () => {
    const snapshot = getCurrentSiteRulesSnapshot();
    return snapshot?.siteKey === siteKey ? snapshot.rules : null;
  }
});
const recruitingAccessors = createAdpRuleAccessors("adp-recruiting", adpRecruitingJson);
const workforcenowAccessors = createAdpRuleAccessors("adp-workforcenow", adpWorkforcenowJson);
export function getAdpAddButtonSelectors() {
  const snapshot = getCurrentSiteRulesSnapshot();
  const accessors = snapshot?.siteKey === "adp-recruiting" ? recruitingAccessors : workforcenowAccessors;
  return {
    clearProfile: accessors.xpath("CLEAR_PROFILE_XP"),
    educationSection: accessors.xpath("EDUCATION_SECTION_XP"),
    addEducation: accessors.xpath("ADD_EDUCATION_XP"),
    experienceSection: accessors.xpath("EXPERIENCE_SECTION_XP"),
    addExperience: accessors.xpath("ADD_EXPERIENCE_XP")
  };
}
export function getAdpAddButtonBuiltinSelectors() {
  const snapshot = getCurrentSiteRulesSnapshot();
  const builtinRules = snapshot?.siteKey === "adp-recruiting" ? adpRecruitingJson : adpWorkforcenowJson;
  return {
    clearProfile: builtinRules.selectorTables.CLEAR_PROFILE_XP[0],
    educationSection: builtinRules.selectorTables.EDUCATION_SECTION_XP[0],
    addEducation: builtinRules.selectorTables.ADD_EDUCATION_XP[0],
    experienceSection: builtinRules.selectorTables.EXPERIENCE_SECTION_XP[0],
    addExperience: builtinRules.selectorTables.ADD_EXPERIENCE_XP[0]
  };
}
