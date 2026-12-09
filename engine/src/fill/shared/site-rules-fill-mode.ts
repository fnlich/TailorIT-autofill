import { Storage } from "../../platform/storage";
import { IS_TEST_BUILD } from "../../api/env-resolver";
import { SITE_RULES_SWITCH_FLAG_KEY, shouldShowSiteRulesSwitch, normalizeSiteRulesFillMode, SITE_RULES_FILL_MODE_KEY } from "../../core/site-rules/fill-mode";
let fillModeStorage = null;
export const getSiteRulesFillModeStorage = () => fillModeStorage ??= new Storage({
  area: "local"
});
export function isSiteRulesSwitchEnabled() {
  let switchFlag = null;
  try {
    switchFlag = window.localStorage?.getItem(SITE_RULES_SWITCH_FLAG_KEY) ?? null;
  } catch {
    switchFlag = null;
  }
  return shouldShowSiteRulesSwitch(switchFlag, IS_TEST_BUILD);
}
export async function readSiteRulesFillModeOverride() {
  if (!isSiteRulesSwitchEnabled()) return null;
  try {
    return normalizeSiteRulesFillMode(await getSiteRulesFillModeStorage().get(SITE_RULES_FILL_MODE_KEY));
  } catch {
    return null;
  }
}
