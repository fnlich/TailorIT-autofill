// Constant values of sites/jobdiva: each defined here once and imported where it is used.
// sites/jobdiva/answer
export const JOBDIVA_PHONE_TYPE_LABEL = "Phone Type";
export const COUNTRY_ALIASES = {
  "cabo verde": ["Cape Verde"],
  "cote d ivoire ivory coast": ["Cote d'Ivoire"],
  curacao: ["Curacao"],
  "democratic republic of the congo": ["Congo, The Democratic Republic of the"],
  "federated states of micronesia": ["Micronesia (Federated States of)"],
  iran: ["Iran (Islamic Republic of)"],
  laos: ["Lao People's Democratic Republic"],
  libya: ["Libyan Arab Jamahiriya"],
  "macao sar": ["Macau"],
  moldova: ["Moldova, Republic of"],
  "north korea": ["Korea, Democratic People's Republic of"],
  "north macedonia": ["Macedonia, The Former Yugoslav Republic of"],
  "palestine state of": ["Palestinian Territory,Occupied"],
  russia: ["Russian Federation"],
  "south korea": ["Korea, Republic of"],
  taiwan: ["Taiwan, Republic of China"],
  tanzania: ["Tanzania, United Republic of"],
  "timor leste": ["East Timor"],
  turkiye: ["Turkey"],
  "united states of america": ["United States"],
  "vatican city state holy see": ["Holy See (Vatican City State)"],
  vietnam: ["Viet Nam"],
  "virgin islands british": ["Virgin Islands, British"],
  "virgin islands us": ["Virgin Islands, U.S."]
};
export const MONTH_ALIASES = {
  jan: "January",
  january: "January",
  feb: "February",
  february: "February",
  mar: "March",
  march: "March",
  apr: "April",
  april: "April",
  may: "May",
  jun: "June",
  june: "June",
  jul: "July",
  july: "July",
  aug: "August",
  august: "August",
  sep: "September",
  sept: "September",
  september: "September",
  oct: "October",
  october: "October",
  nov: "November",
  november: "November",
  dec: "December",
  december: "December"
};
export const STATE_LABELS = ["State", "Province", "State / Province", "State/Province"];
// sites/jobdiva/answer (in hasStateAnswer)
export const HAS_STATE_ANSWER_STATE_LABELS = new Set([...STATE_LABELS, "state", "province"]);
// sites/jobdiva/operations (in expandCollapsedRegCards)
export const LOG_TAG = "[jobdiva expandCollapsed]";
// sites/jobdiva/rules
export const EDUCATION_CONTAINER_XPATH = './/*[contains(translate(@id, "EDUCATION", "education"), "education") or contains(translate(@class, "EDUCATION", "education"), "education")]';
// sites/jobdiva/surface
export const REGISTRATION_SELECTOR = ".jd-reg-title, .jd-reg-card, .jd-actioncard.jd-reg-introcard";
