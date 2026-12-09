// Constant values of sites/jobscore: each defined here once and imported where it is used.
// sites/jobscore/answers
export const STATE_PROVINCE_ABBR_TO_FULL = {
  al: "Alabama",
  ak: "Alaska",
  az: "Arizona",
  ar: "Arkansas",
  ca: "California",
  co: "Colorado",
  ct: "Connecticut",
  de: "Delaware",
  fl: "Florida",
  ga: "Georgia",
  hi: "Hawaii",
  id: "Idaho",
  il: "Illinois",
  in: "Indiana",
  ia: "Iowa",
  ks: "Kansas",
  ky: "Kentucky",
  la: "Louisiana",
  me: "Maine",
  md: "Maryland",
  ma: "Massachusetts",
  mi: "Michigan",
  mn: "Minnesota",
  ms: "Mississippi",
  mo: "Missouri",
  mt: "Montana",
  ne: "Nebraska",
  nv: "Nevada",
  nh: "New Hampshire",
  nj: "New Jersey",
  nm: "New Mexico",
  ny: "New York",
  nc: "North Carolina",
  nd: "North Dakota",
  oh: "Ohio",
  ok: "Oklahoma",
  or: "Oregon",
  pa: "Pennsylvania",
  ri: "Rhode Island",
  sc: "South Carolina",
  sd: "South Dakota",
  tn: "Tennessee",
  tx: "Texas",
  ut: "Utah",
  vt: "Vermont",
  va: "Virginia",
  wa: "Washington",
  wv: "West Virginia",
  wi: "Wisconsin",
  wy: "Wyoming",
  dc: "District of Columbia",
  ab: "Alberta",
  bc: "British Columbia",
  mb: "Manitoba",
  nb: "New Brunswick",
  nl: "Newfoundland and Labrador",
  ns: "Nova Scotia",
  nt: "Northwest Territories",
  nu: "Nunavut",
  on: "Ontario",
  pe: "Prince Edward Island",
  qc: "Quebec",
  sk: "Saskatchewan",
  yt: "Yukon"
};
export const COMPENSATION_RANGE_REGEX = /[\d,.\$kK]+\s*[-~\u2013\u2014toTO]\s*[\d,.\$kK]+/i;
// sites/jobscore/country
export const VERIFY_ATTEMPTS = 6;
export const VERIFY_INTERVAL_MS = 50;
export const COUNTRY_ALIASES = {
  us: new Set(["us", "usa", "united states", "united states of america"]),
  ca: new Set(["ca", "canada"]),
  uk: new Set(["uk", "gb", "great britain", "united kingdom"])
};
// sites/jobscore/operations (in commitStateSelection)
export const MAX_RETRIES = 3;
// sites/jobscore/operations (in uploadResume)
export const UPLOAD_TIMEOUT_MS = 10000;
// sites/jobscore/operations (in fillCoverLetterField)
export const HTML_TAG_PATTERN = /<\/?[a-z][\s\S]*>/i;
// sites/jobscore/rules
export const EEO_SELECTORS = {
  gender: "#genderSection",
  race: "#raceSection",
  protectedVeteran: '[data-context-invalidate="protected_veteran_id"]',
  disability: "#desabilitySection",
  disabilityRadio: '[data-context-invalidate="disability2014_id"]',
  fullName: "#candidate_card_full_name"
};
