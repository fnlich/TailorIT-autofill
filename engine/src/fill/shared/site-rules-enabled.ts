import { SITE_RULES_ENABLED_KEY, normalizeSiteRulesEnabled } from "../../core/site-rules/enabled";
import { SITE_RULES_KILLSWITCH_KEY, normalizeKillSwitch } from "../../core/site-rules/killswitch";
export function createSiteRulesEnabledReader(storageArea) {
  let enabled = false;
  let killSwitch = {};
  let hasEnabledChange = false;
  let hasKillSwitchChange = false;
  return {
    isEnabled: () => enabled,
    getKillSwitch: () => killSwitch,
    prime: async () => {
      try {
        storageArea.onChanged.addListener(changes => {
          if (SITE_RULES_ENABLED_KEY in changes) {
            hasEnabledChange = true;
            enabled = normalizeSiteRulesEnabled(changes[SITE_RULES_ENABLED_KEY]?.newValue);
          }
          if (SITE_RULES_KILLSWITCH_KEY in changes) {
            hasKillSwitchChange = true;
            killSwitch = normalizeKillSwitch(changes[SITE_RULES_KILLSWITCH_KEY]?.newValue);
          }
        });
        const stored = await storageArea.get([SITE_RULES_ENABLED_KEY, SITE_RULES_KILLSWITCH_KEY]);
        if (!hasEnabledChange) enabled = normalizeSiteRulesEnabled(stored?.[SITE_RULES_ENABLED_KEY]);
        if (!hasKillSwitchChange) killSwitch = normalizeKillSwitch(stored?.[SITE_RULES_KILLSWITCH_KEY]);
      } catch {
        if (!hasEnabledChange) enabled = false;
        if (!hasKillSwitchChange) killSwitch = {};
      }
    }
  };
}
let defaultReader = null;
export function getDefaultSiteRulesEnabledReader() {
  if (defaultReader) return defaultReader;
  const localStorageArea = typeof chrome !== "undefined" ? chrome.storage?.local : undefined;
  return defaultReader = localStorageArea ? createSiteRulesEnabledReader({
    get: keys => localStorageArea.get(keys),
    onChanged: {
      addListener: listener => {
        chrome.storage.onChanged.addListener((changes, areaName) => {
          if (areaName === "local") listener(changes);
        });
      }
    }
  }) : {
    isEnabled: () => false,
    getKillSwitch: () => ({}),
    prime: async () => {}
  };
}
