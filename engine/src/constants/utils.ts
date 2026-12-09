// Constant values of utils: each defined here once and imported where it is used.
// utils/address/address-lookup
export const COUNTRY_ALIASES = {
  us: "United States",
  usa: "United States",
  "united states of america": "United States",
  ca: "Canada",
  gb: "United Kingdom",
  uk: "United Kingdom",
  "great britain": "United Kingdom",
  turkey: "Turkiye",
  turkiye: "Turkiye",
  in: "India"
};
// utils/address/location-normalizer
export const US_REGIONS = [{
  code: "AL",
  name: "Alabama"
}, {
  code: "AK",
  name: "Alaska"
}, {
  code: "AZ",
  name: "Arizona"
}, {
  code: "AR",
  name: "Arkansas"
}, {
  code: "AS",
  name: "American Samoa"
}, {
  code: "CA",
  name: "California"
}, {
  code: "CO",
  name: "Colorado"
}, {
  code: "CT",
  name: "Connecticut"
}, {
  code: "DE",
  name: "Delaware"
}, {
  code: "DC",
  name: "District of Columbia"
}, {
  code: "FL",
  name: "Florida"
}, {
  code: "GA",
  name: "Georgia"
}, {
  code: "GU",
  name: "Guam"
}, {
  code: "HI",
  name: "Hawaii"
}, {
  code: "ID",
  name: "Idaho"
}, {
  code: "IL",
  name: "Illinois"
}, {
  code: "IN",
  name: "Indiana"
}, {
  code: "IA",
  name: "Iowa"
}, {
  code: "KS",
  name: "Kansas"
}, {
  code: "KY",
  name: "Kentucky"
}, {
  code: "LA",
  name: "Louisiana"
}, {
  code: "ME",
  name: "Maine"
}, {
  code: "MD",
  name: "Maryland"
}, {
  code: "MA",
  name: "Massachusetts"
}, {
  code: "MI",
  name: "Michigan"
}, {
  code: "MN",
  name: "Minnesota"
}, {
  code: "MS",
  name: "Mississippi"
}, {
  code: "MO",
  name: "Missouri"
}, {
  code: "MP",
  name: "Northern Mariana Islands"
}, {
  code: "MT",
  name: "Montana"
}, {
  code: "NE",
  name: "Nebraska"
}, {
  code: "NV",
  name: "Nevada"
}, {
  code: "NH",
  name: "New Hampshire"
}, {
  code: "NJ",
  name: "New Jersey"
}, {
  code: "NM",
  name: "New Mexico"
}, {
  code: "NY",
  name: "New York"
}, {
  code: "NC",
  name: "North Carolina"
}, {
  code: "ND",
  name: "North Dakota"
}, {
  code: "OH",
  name: "Ohio"
}, {
  code: "OK",
  name: "Oklahoma"
}, {
  code: "OR",
  name: "Oregon"
}, {
  code: "PA",
  name: "Pennsylvania"
}, {
  code: "PR",
  name: "Puerto Rico"
}, {
  code: "RI",
  name: "Rhode Island"
}, {
  code: "SC",
  name: "South Carolina"
}, {
  code: "SD",
  name: "South Dakota"
}, {
  code: "TN",
  name: "Tennessee"
}, {
  code: "TX",
  name: "Texas"
}, {
  code: "UT",
  name: "Utah"
}, {
  code: "VT",
  name: "Vermont"
}, {
  code: "VA",
  name: "Virginia"
}, {
  code: "VI",
  name: "Virgin Islands U.S."
}, {
  code: "WA",
  name: "Washington"
}, {
  code: "WV",
  name: "West Virginia"
}, {
  code: "WI",
  name: "Wisconsin"
}, {
  code: "WY",
  name: "Wyoming"
}];
export const CA_REGIONS = [{
  code: "AB",
  name: "Alberta"
}, {
  code: "BC",
  name: "British Columbia"
}, {
  code: "MB",
  name: "Manitoba"
}, {
  code: "NB",
  name: "New Brunswick"
}, {
  code: "NL",
  name: "Newfoundland and Labrador"
}, {
  code: "NS",
  name: "Nova Scotia"
}, {
  code: "NT",
  name: "Northwest Territories"
}, {
  code: "NU",
  name: "Nunavut"
}, {
  code: "ON",
  name: "Ontario"
}, {
  code: "PE",
  name: "Prince Edward Island"
}, {
  code: "QC",
  name: "Quebec"
}, {
  code: "SK",
  name: "Saskatchewan"
}, {
  code: "YT",
  name: "Yukon"
}];
export const GB_REGIONS = [{
  code: "ENG",
  name: "England"
}, {
  code: "SCT",
  name: "Scotland"
}, {
  code: "WLS",
  name: "Wales"
}, {
  code: "NIR",
  name: "Northern Ireland"
}];
export const ALL_REGIONS = [...US_REGIONS, ...CA_REGIONS, ...GB_REGIONS];
// utils/autofill-answer-pair
export const ARRAY_SECTION_KEYS = new Set(["education", "employment", "experience"]);
// utils/check-linkedin (in isLinkedinDomain)
export const LINKEDIN_DOMAIN_PATTERN = /^https:\/\/(www\.)?linkedin\.com\//;
// utils/check-linkedin (in isLinkedinJobListPage)
export const JOB_LIST_PAGE_PATTERN = /^https:\/\/(www\.)?linkedin\.com\/jobs\/(search|search-results|collections)(?:\/.*|\?.*)?$/;
// utils/check-linkedin (in isLinkedinJobDetailPage)
export const JOB_DETAIL_PAGE_PATTERN = /^https:\/\/(www\.)?linkedin\.com\/jobs\/view\/(?:[^/?#]*-)?\d+(?:[/?#]|$)/;
export const LINKEDIN_PRELOAD_IFRAME_SRC = "https://www.linkedin.com/preload/";
// utils/indexed-db
export const STORE_NAMES = {
  EXTERNAL_JOB_IDS: "externalJob_ids"
};
// utils/job-id
export const RESUME_ID_QUERY_KEY = "resume_id";
export const EXCLUDED_DOMAINS = ["linkedin.com", "tailorit.org"];
export const RELATED_DOMAIN_GROUPS = [["joinbytedance.com", "jobs.bytedance.com"], ["hrmdirect.com", "clearcompany.com"]];
export const ULTIPRO_APPLY_PATH_PATTERN = /^\/.+\/JobBoard\/[^/]+\/(?:Account\/Register|OpportunityApply)(?:\/|$)/;
export const CATSONE_APPLY_PATH_PATTERN = /^\/careers\/[^/]+\/jobs\/[^/]+\/apply\/?$/;
export const TIKTOK_APPLY_PATH_PATTERN = /^\/[^/]+\/resume\/[^/]+\/apply\/?$/;
export const TRUSTED_REFERRER_RULES = [{
  domain: "clearcompany.com"
}, {
  domain: "careers-page.com"
}, {
  domain: "jobscore.com",
  pathPattern: /^\/apply_flow\//
}, {
  domain: "ultipro.com",
  pathPattern: ULTIPRO_APPLY_PATH_PATTERN
}, {
  domain: "ultipro.ca",
  pathPattern: ULTIPRO_APPLY_PATH_PATTERN
}, {
  domain: "rec.pro.ukg.net",
  pathPattern: ULTIPRO_APPLY_PATH_PATTERN
}, {
  domain: "catsone.com",
  pathPattern: CATSONE_APPLY_PATH_PATTERN
}, {
  domain: "tiktokusds.com",
  pathPattern: TIKTOK_APPLY_PATH_PATTERN
}];
export const NESTED_URL_PARAM_RULES = [{
  domain: "ultipro.com",
  pathPattern: ULTIPRO_APPLY_PATH_PATTERN
}, {
  domain: "ultipro.ca",
  pathPattern: ULTIPRO_APPLY_PATH_PATTERN
}, {
  domain: "rec.pro.ukg.net",
  pathPattern: ULTIPRO_APPLY_PATH_PATTERN
}];
export const NESTED_URL_PARAM_KEYS = ["cancelUrl", "redirectUrl"];
export const ISOLVED_INITIAL_APPLY_PATH_PATTERN = /^\/apply\/([1-9]\d*)-0\.php$/;
// utils/job-id (in extractTrustedJobIdFromReferrer)
export const CATSONE_JOB_PATH_PATTERN = /^\/careers\/(\d+)(?:-[^/]+)?\/jobs\/(\d+)(?:-[^/]+)?(?:\/apply)?\/?$/;
// utils/lang
export const ENGLISH_CHAR_REGEX = /[A-Za-z0-9\s\p{Punctuation}\p{Symbol}\u25CF\u2013\u2014\u2026\u02c6]/u;
export const ENGLISH_RATIO_THRESHOLD = 90;
// utils/resume-upload-filename
export const RESUME_EXTENSION_REGEX = /(\.(?:pdf|docx?))$/i;
// utils/star-rating
export const SUBMIT_SUCCESS_TIMEOUT_MS = 30000;
export const EXPOSURE_COOLDOWN_MS = 172800000;
export const TARGET_SITES = ["greenhouse", "lever", "ashby"];
// utils/storage (in clear)
export const PRESERVED_KEYS = ["sentryReplaySession"];
// utils/tailorit-agent-page
export const DEFAULT_TAILORIT_ORIGIN = "https://tailorit.org";
// utils/workday-signup-password
export const SPECIAL_CHARACTER_REGEX = /[!@#$%^&*()_\-+=[\]{};':"\\|,.<>/?`~]/;
