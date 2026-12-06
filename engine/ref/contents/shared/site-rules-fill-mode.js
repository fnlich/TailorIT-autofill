var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getSiteRulesFillModeStorage",
    () => getSiteRulesFillModeStorage
  ),
  parcelHelpers.export(exports, "isSiteRulesSwitchEnabled", () => isSiteRulesSwitchEnabled),
  parcelHelpers.export(
    exports,
    "readSiteRulesFillModeOverride",
    () => readSiteRulesFillModeOverride
  );
var _storage = require("@plasmohq/storage"),
  _envResolver = require("~api/env-resolver"),
  _fillMode = require("~core/site-rules/fill-mode");
let fillModeStorage = null,
  getSiteRulesFillModeStorage = () => fillModeStorage ??= new _storage.Storage({ area: "local" });
function isSiteRulesSwitchEnabled() {
  let switchFlag = null;
  try {
    switchFlag = window.localStorage?.getItem(_fillMode.SITE_RULES_SWITCH_FLAG_KEY) ?? null
  } catch {
    switchFlag = null
  }
  return (0, _fillMode.shouldShowSiteRulesSwitch)(switchFlag, _envResolver.IS_TEST_BUILD)
}
async function readSiteRulesFillModeOverride() {
  if (!isSiteRulesSwitchEnabled()) return null;
  try {
    return (0, _fillMode.normalizeSiteRulesFillMode)(await getSiteRulesFillModeStorage().get(_fillMode.SITE_RULES_FILL_MODE_KEY))
  } catch {
    return null
  }
}
