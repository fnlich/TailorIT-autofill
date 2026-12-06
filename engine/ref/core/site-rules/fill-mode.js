var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "SITE_RULES_SWITCH_FLAG_KEY", () => SITE_RULES_SWITCH_FLAG_KEY),
  parcelHelpers.export(exports, "SITE_RULES_FILL_MODE_KEY", () => SITE_RULES_FILL_MODE_KEY),
  parcelHelpers.export(
    exports,
    "DEFAULT_SITE_RULES_FILL_MODE",
    () => DEFAULT_SITE_RULES_FILL_MODE
  ),
  parcelHelpers.export(
    exports,
    "FORCED_REMOTE_FETCH_BUDGET_MS",
    () => FORCED_REMOTE_FETCH_BUDGET_MS
  ),
  parcelHelpers.export(exports, "normalizeSiteRulesFillMode", () => normalizeSiteRulesFillMode),
  parcelHelpers.export(exports, "shouldShowSiteRulesSwitch", () => shouldShowSiteRulesSwitch);
let SITE_RULES_SWITCH_FLAG_KEY = "TAILORIT_SITE_RULES_SWITCH",
  SITE_RULES_FILL_MODE_KEY = "siteRulesFillMode",
  DEFAULT_SITE_RULES_FILL_MODE = "remote",
  FORCED_REMOTE_FETCH_BUDGET_MS = 3e3;
function normalizeSiteRulesFillMode(mode) {
  return "remote" === mode || "builtin" === mode ? mode : null
}
function shouldShowSiteRulesSwitch(switchFlag, defaultVisible) {
  return "1" === switchFlag || "0" !== switchFlag && defaultVisible
}
