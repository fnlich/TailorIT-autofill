import { SITE_RULES_SWITCH_FLAG_KEY, SITE_RULES_FILL_MODE_KEY, DEFAULT_SITE_RULES_FILL_MODE, FORCED_REMOTE_FETCH_BUDGET_MS } from "../../constants/core";
export { SITE_RULES_SWITCH_FLAG_KEY };
export { SITE_RULES_FILL_MODE_KEY };
export { DEFAULT_SITE_RULES_FILL_MODE };
export { FORCED_REMOTE_FETCH_BUDGET_MS };
export function normalizeSiteRulesFillMode(mode) {
  return mode === "remote" || mode === "builtin" ? mode : null;
}
export function shouldShowSiteRulesSwitch(switchFlag, defaultVisible) {
  return switchFlag === "1" || switchFlag !== "0" && defaultVisible;
}
