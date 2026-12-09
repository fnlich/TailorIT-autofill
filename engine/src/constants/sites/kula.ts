// Constant values of sites/kula: each defined here once and imported where it is used.
// sites/kula/answer (in formatAnswer)
export const ADDRESS_KEYS = ["Address", "address", "Home Address"];
// sites/kula/answer (in formatAnswer)
export const LOCATION_KEYS = ["Location", "location", "Preferred Location", "City"];
// sites/kula/experience-location-match
export const US_STATE_CODES = "AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC".split(" ");
// sites/kula/operations
export const MONTH_INDEX_BY_NAME = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11
};
// sites/kula/operations (in fillSearchField)
export const MAX_ATTEMPTS = 3;
// sites/kula/rules
export const KULA_MONTH_YEAR_DATE_DESCRIPTION = "Return month and year only in MMM YYYY format, for example: Jul 2026. Do not include a day.";
