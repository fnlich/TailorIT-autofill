import { SITE_RULES_AB_KEY } from "../../constants/core";
export { SITE_RULES_AB_KEY };
export function isSiteRulesAbOn(abConfig, siteKey) {
  if (!abConfig || typeof abConfig !== "object" || Array.isArray(abConfig)) return false;
  const flagValue = abConfig[SITE_RULES_AB_KEY];
  if (typeof flagValue !== "string") return false;
  const trimmedFlag = flagValue.trim();
  if (!trimmedFlag) return false;
  if (trimmedFlag === "on") return true;
  const normalizedSiteKey = siteKey.trim().toLowerCase();
  return trimmedFlag.split(",").map(entry => entry.trim().toLowerCase()).some(entry => entry !== "on" && entry === normalizedSiteKey);
}
