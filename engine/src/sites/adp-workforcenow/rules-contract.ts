import { getCurrentSiteRulesSnapshot } from "../../fill/shared/site-rules-session";
import { createSiteRuleAccessors } from "../../core/site-rules/site-accessors";
import adpWorkforcenowJson from "../../constants/site-rules/adp-workforcenow.json";
import { SITE_KEY } from "../../constants/sites/adp-workforcenow";
const siteRuleAccessors = createSiteRuleAccessors({
  siteKey: SITE_KEY,
  builtin: adpWorkforcenowJson,
  getSnapshotRules: () => {
    const snapshot = getCurrentSiteRulesSnapshot();
    return snapshot?.siteKey === SITE_KEY ? snapshot.rules : null;
  }
});
export function getMdfLabelSelector() {
  return siteRuleAccessors.css("MDF_LABEL_CSS");
}
