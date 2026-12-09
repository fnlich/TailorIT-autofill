import { SITE_RULES_ENABLED_KEY, SITE_RULES_ENABLED_CONFIG_FIELD, SITE_RULES_ENABLED_SYNC_ATTEMPTED_AT_KEY, SITE_RULES_ENABLED_SYNC_TTL_MS } from "../../constants/core";
export { SITE_RULES_ENABLED_KEY };
export { SITE_RULES_ENABLED_CONFIG_FIELD };
export function normalizeSiteRulesEnabled(value) {
  return value === true;
}
export function readSiteRulesEnabledFromConfig(config) {
  let rawValue;
  if (config instanceof Map) {
    if (!config.has(SITE_RULES_ENABLED_CONFIG_FIELD)) return null;
    rawValue = config.get(SITE_RULES_ENABLED_CONFIG_FIELD);
  } else {
    if (!config || typeof config !== "object" || !(SITE_RULES_ENABLED_CONFIG_FIELD in config)) return null;
    rawValue = config[SITE_RULES_ENABLED_CONFIG_FIELD];
  }
  return normalizeSiteRulesEnabled(rawValue);
}
export function shouldRunSiteRulesSession(localEnabled, remoteEnabled) {
  return remoteEnabled !== null || localEnabled;
}
export { SITE_RULES_ENABLED_SYNC_ATTEMPTED_AT_KEY };
export { SITE_RULES_ENABLED_SYNC_TTL_MS };
export function isSiteRulesEnabledSyncDue(lastAttemptedAt, now, ttlMs) {
  return typeof lastAttemptedAt !== "number" || !Number.isFinite(lastAttemptedAt) || now < lastAttemptedAt || now - lastAttemptedAt > ttlMs;
}
