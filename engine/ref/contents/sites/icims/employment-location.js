var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "splitIcimsEmploymentLocation",
    () => splitIcimsEmploymentLocation
  );
var _constants = require("~constants"),
  _phoneCountryCode = require("~core/phone-country-code");
function splitIcimsEmploymentLocation(location) {
  let parts = location.split(/[,;]/).map(part => part.trim()).filter(Boolean);
  if (!parts.length) return {};
  let lastPart = parts[parts.length - 1];
  if (1 === parts.length && lastPart.length <= 3) return {};
  let iso2 = (0, _phoneCountryCode.resolveIso2FromCountryName)(lastPart);
  if (!iso2) return {};
  let country = "us" === iso2 ? "United States" : lastPart;
  if ("us" !== iso2) return { country: country };
  let stateNames = new Set(Object.values(_constants.STATE_MAP).map(stateName => stateName.toLowerCase())),
    matchedStates = parts.slice(0, -1)
      .flatMap(part => {
        let mappedState = _constants.STATE_MAP[part.toUpperCase()];
        return mappedState
          ? [mappedState]
          : stateNames.has(part.toLowerCase())
            ? [Object.values(_constants.STATE_MAP).find(stateName => stateName.toLowerCase() === part.toLowerCase())]
            : []
      }),
    uniqueStates = [...new Set(matchedStates)];
  return { country: country, ...1 === uniqueStates.length ? { state: uniqueStates[0] } : {} }
}
