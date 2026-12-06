var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isEquivalentKulaExperienceLocation",
    () => isEquivalentKulaExperienceLocation
  );
var _constants = require("~constants");
let US_STATE_CODES = "AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC".split(" "),
  US_STATE_NAMES = new Set(US_STATE_CODES.map(stateCode => (0, _constants.STATE_MAP)[stateCode].toLowerCase())),
  normalizeLocationPart = text => text.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
function parseUsLocation(location, allowCityState) {
  let parts = location.split(",").map(normalizeLocationPart);
  return 3 !== parts.length && (allowCityState || 2 !== parts.length)
    || !parts[0]
    || !US_STATE_NAMES.has(parts[1])
    || /\bcounty\b/.test(parts[0])
    || 3 === parts.length && !["usa", "united states"].includes(parts[2])
    ? null
    : parts.slice(0, 2)
}
function isEquivalentKulaExperienceLocation(experienceLocation, candidateLocation) {
  let parsedExperience = parseUsLocation(experienceLocation, false),
    parsedCandidate = parseUsLocation(candidateLocation, true);
  return !!parsedExperience
    && !!parsedCandidate
    && parsedExperience[0] === parsedCandidate[0]
    && parsedExperience[1] === parsedCandidate[1]
}
