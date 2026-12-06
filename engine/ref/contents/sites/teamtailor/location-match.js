var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function isTeamtailorLocationMatch(sourceLocation, targetLocation) {
  let normalize = text => "string" == typeof text ? text.trim().replace(/\s+/g, " ").toLowerCase() : "",
    normalizedSource = normalize(sourceLocation),
    normalizedTarget = normalize(targetLocation);
  if (!normalizedSource || !normalizedTarget) return false;
  if (normalizedSource === normalizedTarget) return true;
  let statePairsText = "alabama:al|alaska:ak|arizona:az|arkansas:ar|california:ca|colorado:co|connecticut:ct|delaware:de|district of columbia:dc|florida:fl|georgia:ga|hawaii:hi|idaho:id|illinois:il|indiana:in|iowa:ia|kansas:ks|kentucky:ky|louisiana:la|maine:me|maryland:md|massachusetts:ma|michigan:mi|minnesota:mn|mississippi:ms|missouri:mo|montana:mt|nebraska:ne|nevada:nv|new hampshire:nh|new jersey:nj|new mexico:nm|new york:ny|north carolina:nc|north dakota:nd|ohio:oh|oklahoma:ok|oregon:or|pennsylvania:pa|rhode island:ri|south carolina:sc|south dakota:sd|tennessee:tn|texas:tx|utah:ut|vermont:vt|virginia:va|washington:wa|west virginia:wv|wisconsin:wi|wyoming:wy",
    stateAbbreviations = Object.fromEntries(statePairsText.split("|")
      .flatMap(pair => {
        let[stateName, stateCode] = pair.split(":");
        return [[stateName, stateCode], [stateCode, stateCode]]
      })),
    directionAbbreviations = {
      north: "n",
      south: "s",
      east: "e",
      west: "w",
      northeast: "ne",
      northwest: "nw",
      southeast: "se",
      southwest: "sw",
      n: "n",
      s: "s",
      e: "e",
      w: "w",
      ne: "ne",
      nw: "nw",
      se: "se",
      sw: "sw"
    },
    streetSuffixAbbreviations = {
      street: "st",
      st: "st",
      avenue: "ave",
      ave: "ave",
      boulevard: "blvd",
      blvd: "blvd",
      road: "rd",
      rd: "rd",
      drive: "dr",
      dr: "dr",
      lane: "ln",
      ln: "ln",
      court: "ct",
      ct: "ct",
      circle: "cir",
      cir: "cir",
      place: "pl",
      pl: "pl",
      terrace: "ter",
      ter: "ter",
      parkway: "pkwy",
      pkwy: "pkwy",
      highway: "hwy",
      hwy: "hwy",
      trail: "trl",
      trl: "trl",
      way: "way"
    },
    stripTrailingDot = word => word.replace(/\.$/, ""),
    normalizeStreet = street => {
      let words = street.split(" ");
      if (!/^\d+[a-z]?$/.test(words[0]) || words.length < 3) return null;
      let unitIndex = words.findIndex((word, index) => index > 0 && /^(apt\.?|apartment|unit|suite|ste\.?|#.*)$/.test(word)),
        streetEnd = unitIndex < 0 ? words.length : unitIndex;
      if (streetEnd < 3) return null;
      let suffixIndex = streetEnd - 1;
      directionAbbreviations[stripTrailingDot(words[suffixIndex])]
        && suffixIndex > 2
        && (words[suffixIndex] = directionAbbreviations[stripTrailingDot(words[suffixIndex])],
          suffixIndex--);
      let suffixAbbreviation = streetSuffixAbbreviations[stripTrailingDot(words[suffixIndex])];
      return !suffixAbbreviation || suffixIndex < 2
        ? null
        : (words[suffixIndex] = suffixAbbreviation,
          suffixIndex > 2
            && directionAbbreviations[stripTrailingDot(words[1])]
            && (words[1] = directionAbbreviations[stripTrailingDot(words[1])]),
          words.join(" "))
    },
    parseAddress = address => {
      let parts = address.split(",").map(part => part.trim());
      if (/^(us|usa|united states|united states of america)$/.test(parts.at(-1)) && parts.pop(),
        parts.length < 2 || parts.length > 4)
        return null;
      let streetPart = parts[0],
        city = parts[1],
        stateZip = parts.slice(2).join(" ");
      if (2 === parts.length) {
        let zipMatch = city.match(/ (\d{5}(?:-\d{4})?)$/);
        if (!zipMatch) return null;
        let cityAndState = city.slice(0, -zipMatch[0].length),
          matchedState = Object
            .keys(stateAbbreviations)
            .sort((stateA, stateB) => stateB.length - stateA.length)
            .find(candidateState => cityAndState.endsWith(` ${candidateState}`));
        if (!matchedState) return null;
        city = cityAndState.slice(0, -(matchedState.length + 1)),
          stateZip = `${matchedState} ${zipMatch[1]}`
      }
      let stateZipMatch = stateZip.match(/^([a-z ]+) (\d{5})(-\d{4})?$/);
      if (!stateZipMatch || !stateAbbreviations[stateZipMatch[1]] || !city || !/^[a-z .'-]+$/.test(city)) return null;
      let normalizedStreet = normalizeStreet(streetPart);
      return normalizedStreet
        ? {
          street: normalizedStreet,
          city: city,
          state: stateAbbreviations[stateZipMatch[1]],
          zip: stateZipMatch[2],
          plus4: stateZipMatch[3] || ""
        }
        : null
    },
    parsedSource = parseAddress(normalizedSource),
    parsedTarget = parseAddress(normalizedTarget);
  return !!parsedSource
    && !!parsedTarget
    && parsedSource.street === parsedTarget.street
    && parsedSource.city === parsedTarget.city
    && parsedSource.state === parsedTarget.state
    && parsedSource.zip === parsedTarget.zip
    && (!parsedSource.plus4 || parsedSource.plus4 === parsedTarget.plus4)
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isTeamtailorLocationMatch", () => isTeamtailorLocationMatch)
