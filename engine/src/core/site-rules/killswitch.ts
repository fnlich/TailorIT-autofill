import { SITE_RULES_KILLSWITCH_KEY, SITE_RULES_KILLSWITCH_CONFIG_FIELD } from "../../constants/core";
export { SITE_RULES_KILLSWITCH_KEY };
export { SITE_RULES_KILLSWITCH_CONFIG_FIELD };
const isPlainObject = value => typeof value === "object" && value !== null && !Array.isArray(value);
export function normalizeKillSwitch(rawKillSwitch) {
  const killSwitch = {};
  if (!isPlainObject(rawKillSwitch)) return killSwitch;
  for (const [siteKey, mode] of Object.entries(rawKillSwitch)) if (mode === "off") killSwitch[siteKey] = "off";
  return killSwitch;
}
export function readKillSwitchFromConfig(config) {
  let rawValue;
  if (config instanceof Map) {
    if (!config.has(SITE_RULES_KILLSWITCH_CONFIG_FIELD)) return null;
    rawValue = config.get(SITE_RULES_KILLSWITCH_CONFIG_FIELD);
  } else {
    if (!isPlainObject(config) || !(SITE_RULES_KILLSWITCH_CONFIG_FIELD in config)) return null;
    rawValue = config[SITE_RULES_KILLSWITCH_CONFIG_FIELD];
  }
  return normalizeKillSwitch(rawValue);
}
export function killswitchModeFor(killSwitch, siteKey) {
  return killSwitch[siteKey] === "off" ? "off" : "normal";
}
export function killSwitchEquals(left, right) {
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  return leftKeys.length === rightKeys.length && leftKeys.every(siteKey => right[siteKey] === left[siteKey]);
}
