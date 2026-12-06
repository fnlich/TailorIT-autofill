var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "createSiteRulesEnabledReader",
    () => createSiteRulesEnabledReader
  ),
  parcelHelpers.export(
    exports,
    "getDefaultSiteRulesEnabledReader",
    () => getDefaultSiteRulesEnabledReader
  );
var _enabled = require("~core/site-rules/enabled"),
  _killswitch = require("~core/site-rules/killswitch");
function createSiteRulesEnabledReader(storageArea) {
  let enabled = false,
    killSwitch = {},
    hasEnabledChange = false,
    hasKillSwitchChange = false;
  return {
    isEnabled: () => enabled,
    getKillSwitch: () => killSwitch,
    prime: async() => {
      try {
        storageArea.onChanged.addListener(changes => {
          _enabled.SITE_RULES_ENABLED_KEY in changes
            && (hasEnabledChange = true,
              enabled = (0, _enabled.normalizeSiteRulesEnabled)(changes[_enabled.SITE_RULES_ENABLED_KEY]?.newValue)),
            _killswitch.SITE_RULES_KILLSWITCH_KEY in changes
              && (hasKillSwitchChange = true,
                killSwitch = (0, _killswitch.normalizeKillSwitch)(changes[_killswitch.SITE_RULES_KILLSWITCH_KEY]?.newValue))
        });
        let stored = await storageArea.get([_enabled.SITE_RULES_ENABLED_KEY, _killswitch.SITE_RULES_KILLSWITCH_KEY]);
        hasEnabledChange || (enabled = (0, _enabled.normalizeSiteRulesEnabled)(stored?.[_enabled.SITE_RULES_ENABLED_KEY])),
          hasKillSwitchChange
            || (killSwitch = (0, _killswitch.normalizeKillSwitch)(stored?.[_killswitch.SITE_RULES_KILLSWITCH_KEY]))
      } catch {
        hasEnabledChange || (enabled = false),
          hasKillSwitchChange || (killSwitch = {})
      }
    }
  }
}
let defaultReader = null;
function getDefaultSiteRulesEnabledReader() {
  if (defaultReader) return defaultReader;
  let localStorageArea = "undefined" != typeof chrome ? chrome.storage?.local : undefined;
  return defaultReader = localStorageArea
    ? createSiteRulesEnabledReader({
      get: keys => localStorageArea.get(keys),
      onChanged: {
        addListener: listener => {
          chrome.storage.onChanged.addListener((changes, areaName) => {
            "local" === areaName && listener(changes)
          })
        }
      }
    })
    : { isEnabled: () => false, getKillSwitch: () => ({}), prime: async() => {} }
}
