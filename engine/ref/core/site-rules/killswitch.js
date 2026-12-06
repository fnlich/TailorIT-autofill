var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "SITE_RULES_KILLSWITCH_KEY", () => SITE_RULES_KILLSWITCH_KEY),
  parcelHelpers.export(
    exports,
    "SITE_RULES_KILLSWITCH_CONFIG_FIELD",
    () => SITE_RULES_KILLSWITCH_CONFIG_FIELD
  ),
  parcelHelpers.export(exports, "normalizeKillSwitch", () => normalizeKillSwitch),
  parcelHelpers.export(exports, "readKillSwitchFromConfig", () => readKillSwitchFromConfig),
  parcelHelpers.export(exports, "killswitchModeFor", () => killswitchModeFor),
  parcelHelpers.export(exports, "killSwitchEquals", () => killSwitchEquals);
let SITE_RULES_KILLSWITCH_KEY = "siteRulesKillSwitch",
  SITE_RULES_KILLSWITCH_CONFIG_FIELD = "siteRulesKillSwitch",
  isPlainObject = value => "object" == typeof value && null !== value && !Array.isArray(value);
function normalizeKillSwitch(rawKillSwitch) {
  let killSwitch = {};
  if (!isPlainObject(rawKillSwitch)) return killSwitch;
  for (let[siteKey, mode]of Object.entries(rawKillSwitch))
    "off" === mode && (killSwitch[siteKey] = "off");
  return killSwitch
}
function readKillSwitchFromConfig(config) {
  let rawValue;
  if (config instanceof Map) {
    if (!config.has(SITE_RULES_KILLSWITCH_CONFIG_FIELD)) return null;
    rawValue = config.get(SITE_RULES_KILLSWITCH_CONFIG_FIELD)
  } else {
    if (!isPlainObject(config) || !(SITE_RULES_KILLSWITCH_CONFIG_FIELD in config)) return null;
    rawValue = config[SITE_RULES_KILLSWITCH_CONFIG_FIELD]
  }
  return normalizeKillSwitch(rawValue)
}
function killswitchModeFor(killSwitch, siteKey) {
  return "off" === killSwitch[siteKey] ? "off" : "normal"
}
function killSwitchEquals(left, right) {
  let leftKeys = Object.keys(left), rightKeys = Object.keys(right);
  return leftKeys.length === rightKeys.length && leftKeys.every(siteKey => right[siteKey] === left[siteKey])
}
