// Constant values of sites/hrmdirect: each defined here once and imported where it is used.
// sites/hrmdirect/country
export const MIN_COUNTRY_OPTION_COUNT = 200;
export const COUNTRY_COMMIT_POLL_COUNT = 6;
export const COUNTRY_COMMIT_POLL_MS = 50;
export const STATE_PROVINCE_STABLE_POLLS = 2;
export const COUNTRY_ALIASES = {
  US: new Set(["us", "usa", "united states", "united states of america"]),
  CA: new Set(["ca", "canada"]),
  GB: new Set(["uk", "gb", "great britain", "united kingdom"])
};
export const SUPPLEMENTAL_COUNTRIES = [{
  iso2: "BL",
  names: ["Saint Barthelemy"]
}, {
  iso2: "BQ",
  names: ["Bonaire", "Saba", "Sint Eustatius", "Bonaire Sint Eustatius and Saba", "Caribbean Netherlands"]
}, {
  iso2: "EH",
  names: ["Western Sahara"]
}, {
  iso2: "GG",
  names: ["Guernsey"]
}, {
  iso2: "IM",
  names: ["Isle of Man"]
}, {
  iso2: "JE",
  names: ["Jersey"]
}, {
  iso2: "ME",
  names: ["Montenegro"]
}, {
  iso2: "MF",
  names: ["Saint Martin French part"]
}, {
  iso2: "RS",
  names: ["Serbia", "CS"]
}, {
  iso2: "SS",
  names: ["South Sudan"]
}, {
  iso2: "UM",
  names: ["United States Minor Outlying Islands"]
}];
export const LEGACY_ISO2_REPLACEMENTS = {
  CS: "RS",
  FX: "FR"
};
// sites/hrmdirect/operations (in addEduOrExpSection)
export const MAX_RETRIES = 30;
// sites/hrmdirect/reference-fields
export const REFERENCE_SECTION_TITLE_REGEX = /^(?:(?:professional|personal|employment)\s+)?references?(?:\s+(?:contact|contacts|details|information))?\s*[:*]?$/i;
// sites/hrmdirect/submit-tracking
export const CONTINUE_LOCALIZED_KEY = "forms.application.continue";
export const SUBMIT_LOCALIZED_KEY = "forms.application.submit";
