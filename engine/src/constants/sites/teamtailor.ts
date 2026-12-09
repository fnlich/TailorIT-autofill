// Constant values of sites/teamtailor: each defined here once and imported where it is used.
// sites/teamtailor/index (in submitApplication)
export const SUBMIT_XPATH = './input[@type="submit"]';
// sites/teamtailor/location-match (in isTeamtailorLocationMatch)
export const STATE_PAIRS_TEXT = "alabama:al|alaska:ak|arizona:az|arkansas:ar|california:ca|colorado:co|connecticut:ct|delaware:de|district of columbia:dc|florida:fl|georgia:ga|hawaii:hi|idaho:id|illinois:il|indiana:in|iowa:ia|kansas:ks|kentucky:ky|louisiana:la|maine:me|maryland:md|massachusetts:ma|michigan:mi|minnesota:mn|mississippi:ms|missouri:mo|montana:mt|nebraska:ne|nevada:nv|new hampshire:nh|new jersey:nj|new mexico:nm|new york:ny|north carolina:nc|north dakota:nd|ohio:oh|oklahoma:ok|oregon:or|pennsylvania:pa|rhode island:ri|south carolina:sc|south dakota:sd|tennessee:tn|texas:tx|utah:ut|vermont:vt|virginia:va|washington:wa|west virginia:wv|wisconsin:wi|wyoming:wy";
// sites/teamtailor/location-match (in isTeamtailorLocationMatch)
export const DIRECTION_ABBREVIATIONS = {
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
};
// sites/teamtailor/location-match (in isTeamtailorLocationMatch)
export const STREET_SUFFIX_ABBREVIATIONS = {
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
};
// sites/teamtailor/location
export const LOCATION_OWNER_SELECTOR = '[data-controller~="forms--inputs--location"]';
// sites/teamtailor/phone-country-code
export const OPTION_SELECTOR = 'li[role="option"], li.iti__country';
// sites/teamtailor/rules
export const TEAMTAILOR_APPLICATION_FORM_SELECTOR = "dd-frame#application_form";
export const TEAMTAILOR_COVER_LETTER_TEXTAREA_SELECTOR = 'textarea[name="candidate[job_applications_attributes][0][cover_letter]"], textarea[id="candidate_job_applications_attributes_0_cover_letter"]';
export const CONSENT_CHECKBOX_SELECTOR = 'input[type="checkbox"][name="candidate[consent_given]"], input[type="checkbox"][name="candidate[consent_given_future_jobs]"]';
