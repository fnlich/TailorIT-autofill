var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "SITE_RULES_AB_KEY", () => SITE_RULES_AB_KEY),
  parcelHelpers.export(exports, "isSiteRulesAbOn", () => isSiteRulesAbOn);
let SITE_RULES_AB_KEY = "autofill_site_rules";
function isSiteRulesAbOn(abConfig, siteKey) {
  if (!abConfig || "object" != typeof abConfig || Array.isArray(abConfig)) return false;
  let flagValue = abConfig[SITE_RULES_AB_KEY];
  if ("string" != typeof flagValue) return false;
  let trimmedFlag = flagValue.trim();
  if (!trimmedFlag) return false;
  if ("on" === trimmedFlag) return true;
  let normalizedSiteKey = siteKey.trim().toLowerCase();
  return trimmedFlag
    .split(",")
    .map(entry => entry.trim().toLowerCase())
    .some(entry => "on" !== entry && entry === normalizedSiteKey)
}
