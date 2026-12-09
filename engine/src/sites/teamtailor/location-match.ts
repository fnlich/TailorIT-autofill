import { STATE_PAIRS_TEXT, DIRECTION_ABBREVIATIONS, STREET_SUFFIX_ABBREVIATIONS } from "../../constants/sites/teamtailor";
export function isTeamtailorLocationMatch(sourceLocation, targetLocation) {
  const normalize = text => typeof text === "string" ? text.trim().replace(/\s+/g, " ").toLowerCase() : "";
  const normalizedSource = normalize(sourceLocation);
  const normalizedTarget = normalize(targetLocation);
  if (!normalizedSource || !normalizedTarget) return false;
  if (normalizedSource === normalizedTarget) return true;
  const stateAbbreviations = Object.fromEntries(STATE_PAIRS_TEXT.split("|").flatMap(pair => {
    const [stateName, stateCode] = pair.split(":");
    return [[stateName, stateCode], [stateCode, stateCode]];
  }));
  const stripTrailingDot = word => word.replace(/\.$/, "");
  const normalizeStreet = street => {
    const words = street.split(" ");
    if (!/^\d+[a-z]?$/.test(words[0]) || words.length < 3) return null;
    const unitIndex = words.findIndex((word, index) => index > 0 && /^(apt\.?|apartment|unit|suite|ste\.?|#.*)$/.test(word));
    const streetEnd = unitIndex < 0 ? words.length : unitIndex;
    if (streetEnd < 3) return null;
    let suffixIndex = streetEnd - 1;
    if (DIRECTION_ABBREVIATIONS[stripTrailingDot(words[suffixIndex])] && suffixIndex > 2) {
      words[suffixIndex] = DIRECTION_ABBREVIATIONS[stripTrailingDot(words[suffixIndex])];
      suffixIndex--;
    }
    const suffixAbbreviation = STREET_SUFFIX_ABBREVIATIONS[stripTrailingDot(words[suffixIndex])];
    return !suffixAbbreviation || suffixIndex < 2 ? null : (words[suffixIndex] = suffixAbbreviation, suffixIndex > 2 && DIRECTION_ABBREVIATIONS[stripTrailingDot(words[1])] && (words[1] = DIRECTION_ABBREVIATIONS[stripTrailingDot(words[1])]), words.join(" "));
  };
  const parseAddress = address => {
    const parts = address.split(",").map(part => part.trim());
    if (/^(us|usa|united states|united states of america)$/.test(parts.at(-1))) parts.pop();
    if (parts.length < 2 || parts.length > 4) return null;
    const streetPart = parts[0];
    let city = parts[1];
    let stateZip = parts.slice(2).join(" ");
    if (parts.length === 2) {
      const zipMatch = city.match(/ (\d{5}(?:-\d{4})?)$/);
      if (!zipMatch) return null;
      const cityAndState = city.slice(0, -zipMatch[0].length);
      const matchedState = Object.keys(stateAbbreviations).sort((stateA, stateB) => stateB.length - stateA.length).find(candidateState => cityAndState.endsWith(` ${candidateState}`));
      if (!matchedState) return null;
      city = cityAndState.slice(0, -(matchedState.length + 1));
      stateZip = `${matchedState} ${zipMatch[1]}`;
    }
    const stateZipMatch = stateZip.match(/^([a-z ]+) (\d{5})(-\d{4})?$/);
    if (!stateZipMatch || !stateAbbreviations[stateZipMatch[1]] || !city || !/^[a-z .'-]+$/.test(city)) return null;
    const normalizedStreet = normalizeStreet(streetPart);
    return normalizedStreet ? {
      street: normalizedStreet,
      city,
      state: stateAbbreviations[stateZipMatch[1]],
      zip: stateZipMatch[2],
      plus4: stateZipMatch[3] || ""
    } : null;
  };
  const parsedSource = parseAddress(normalizedSource);
  const parsedTarget = parseAddress(normalizedTarget);
  return !!parsedSource && !!parsedTarget && parsedSource.street === parsedTarget.street && parsedSource.city === parsedTarget.city && parsedSource.state === parsedTarget.state && parsedSource.zip === parsedTarget.zip && (!parsedSource.plus4 || parsedSource.plus4 === parsedTarget.plus4);
}
