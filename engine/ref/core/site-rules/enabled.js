var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "SITE_RULES_ENABLED_KEY", () => SITE_RULES_ENABLED_KEY),
  parcelHelpers.export(
    exports,
    "SITE_RULES_ENABLED_CONFIG_FIELD",
    () => SITE_RULES_ENABLED_CONFIG_FIELD
  ),
  parcelHelpers.export(exports, "normalizeSiteRulesEnabled", () => normalizeSiteRulesEnabled),
  parcelHelpers.export(
    exports,
    "readSiteRulesEnabledFromConfig",
    () => readSiteRulesEnabledFromConfig
  ),
  parcelHelpers.export(exports, "shouldRunSiteRulesSession", () => shouldRunSiteRulesSession),
  parcelHelpers.export(
    exports,
    "SITE_RULES_ENABLED_SYNC_ATTEMPTED_AT_KEY",
    () => SITE_RULES_ENABLED_SYNC_ATTEMPTED_AT_KEY
  ),
  parcelHelpers.export(
    exports,
    "SITE_RULES_ENABLED_SYNC_TTL_MS",
    () => SITE_RULES_ENABLED_SYNC_TTL_MS
  ),
  parcelHelpers.export(exports, "isSiteRulesEnabledSyncDue", () => isSiteRulesEnabledSyncDue);
let SITE_RULES_ENABLED_KEY = "siteRulesEnabled",
  SITE_RULES_ENABLED_CONFIG_FIELD = "siteRulesEnabled";
function normalizeSiteRulesEnabled(value) {
  return true === value
}
function readSiteRulesEnabledFromConfig(config) {
  let rawValue;
  if (config instanceof Map) {
    if (!config.has(SITE_RULES_ENABLED_CONFIG_FIELD)) return null;
    rawValue = config.get(SITE_RULES_ENABLED_CONFIG_FIELD)
  } else {
    if (!config || "object" != typeof config || !(SITE_RULES_ENABLED_CONFIG_FIELD in config)) return null;
    rawValue = config[SITE_RULES_ENABLED_CONFIG_FIELD]
  }
  return normalizeSiteRulesEnabled(rawValue)
}
function shouldRunSiteRulesSession(localEnabled, remoteEnabled) {
  return null !== remoteEnabled || localEnabled
}
let SITE_RULES_ENABLED_SYNC_ATTEMPTED_AT_KEY = "siteRulesEnabledSyncAttemptedAt",
  SITE_RULES_ENABLED_SYNC_TTL_MS = 9e5;
function isSiteRulesEnabledSyncDue(lastAttemptedAt, now, ttlMs) {
  return "number" != typeof lastAttemptedAt
    || !Number.isFinite(lastAttemptedAt)
    || now < lastAttemptedAt
    || now - lastAttemptedAt > ttlMs
}
