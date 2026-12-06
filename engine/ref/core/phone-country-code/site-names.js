// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "SITE_COUNTRY_NAME_ENTRIES", () => SITE_COUNTRY_NAME_ENTRIES),
  parcelHelpers.export(exports, "getIso2ForSiteCountryName", () => getIso2ForSiteCountryName);
let SITE_COUNTRY_ALIASES = [
    { alias: "chinese mainland", iso2: "cn", source: "bytedance" },
    { alias: "mainland china", iso2: "cn", source: "bytedance" },
    {
      alias: "people s republic of china",
      iso2: "cn",
      source: "dayforce phone dropdown fixture"
    },
    { alias: "united states of america", iso2: "us", source: "bytedance" },
    {
      alias: "usa",
      iso2: "us",
      source: "common abbreviation (frequent in backend answers)" /*zh*/
    },
    {
      alias: "us",
      iso2: "us",
      source: "common abbreviation (frequent in backend answers)" /*zh*/
    },
    {
      alias: "u s a",
      iso2: "us",
      source: "common abbreviation (frequent in backend answers)" /*zh*/
    },
    {
      alias: "ca",
      iso2: "ca",
      source: "rippling / icims address country field" /*zh*/
    },
    { alias: "uk", iso2: "gb", source: "amazon 1.18 / backend answer" /*zh*/ },
    { alias: "great britain", iso2: "gb", source: "backend answer" /*zh*/ },
    { alias: "britain", iso2: "gb", source: "backend answer" /*zh*/ },
    { alias: "england", iso2: "gb", source: "backend answer" /*zh*/ },
    { alias: "gb", iso2: "gb", source: "backend answer" /*zh*/ },
    {
      alias: "korea south",
      iso2: "kr",
      source: "site option text" /*zh*/
    },
    {
      alias: "korea republic of",
      iso2: "kr",
      source: "site option text" /*zh*/
    },
    {
      alias: "republic of korea",
      iso2: "kr",
      source: "site option text" /*zh*/
    },
    {
      alias: "korea north",
      iso2: "kp",
      source: "site option text" /*zh*/
    },
    { alias: "uae", iso2: "ae", source: "backend answer" /*zh*/ },
    {
      alias: "viet nam",
      iso2: "vn",
      source: "site option text" /*zh*/
    },
    {
      alias: "the netherlands",
      iso2: "nl",
      source: "site option text" /*zh*/
    },
    { alias: "holland", iso2: "nl", source: "backend answer" /*zh*/ },
    {
      alias: "czechia",
      iso2: "cz",
      source: "site option text" /*zh*/
    },
    {
      alias: "russian federation",
      iso2: "ru",
      source: "site option text" /*zh*/
    },
    {
      alias: "hong kong sar",
      iso2: "hk",
      source: "site option text" /*zh*/
    },
    {
      alias: "hong kong sar china",
      iso2: "hk",
      source: "site option text" /*zh*/
    },
    {
      alias: "taiwan province of china",
      iso2: "tw",
      source: "site option text" /*zh*/
    },
    { alias: "macao", iso2: "mo", source: "site option text" /*zh*/ },
    { alias: "burma", iso2: "mm", source: "site option text" /*zh*/ },
    {
      alias: "cote d ivoire",
      iso2: "ci",
      source: "site option text" /*zh*/
    },
    {
      alias: "holy see vatican city state",
      iso2: "va",
      source: "dayforce live page" /*zh*/
    },
    { alias: "holy see", iso2: "va", source: "dayforce live page" /*zh*/ },
    {
      alias: "turkiye",
      iso2: "tr",
      source: "dayforce live page (officially renamed in 2022)" /*zh*/
    },
    { alias: "republic of the congo", iso2: "cg", source: "dayforce live page" /*zh*/ },
    { alias: "republic of congo", iso2: "cg", source: "dayforce live page" /*zh*/ },
    {
      alias: "democratic republic of the congo",
      iso2: "cd",
      source: "dayforce live page" /*zh*/
    },
    {
      alias: "democratic republic of congo",
      iso2: "cd",
      source: "dayforce live page" /*zh*/
    },
    {
      alias: "czech republic",
      iso2: "cz",
      source: "dayforce live page (old country name)" /*zh*/
    },
    {
      alias: "bonaire sint eustatius and saba",
      iso2: "bq",
      source: "dayforce live page (ITI writes Caribbean Netherlands)" /*zh*/
    },
    { alias: "brunei darussalam", iso2: "bn", source: "dayforce live page" /*zh*/ },
    {
      alias: "hong kong",
      iso2: "hk",
      source: "dayforce live page (ITI writes Hong Kong SAR China)" /*zh*/
    },
    {
      alias: "lao people s democratic republic",
      iso2: "la",
      source: "dayforce live page" /*zh*/
    },
    { alias: "syrian arab republic", iso2: "sy", source: "dayforce live page" /*zh*/ },
    {
      alias: "state of palestine",
      iso2: "ps",
      source: "dayforce live page (ITI writes Palestinian Territories)" /*zh*/
    },
    { alias: "palestine", iso2: "ps", source: "dayforce live page" /*zh*/ },
    {
      alias: "kosovo",
      iso2: "xk",
      source: "dayforce live page (missing from ITI data)" /*zh*/
    }
  ],
  SITE_COUNTRY_NAME_ENTRIES = SITE_COUNTRY_ALIASES.map(entry => ({ name: entry.alias, iso2: entry.iso2 })),
  SITE_ALIAS_TO_ISO2 = new Map(SITE_COUNTRY_ALIASES.map(entry => [entry.alias, entry.iso2]));
function getIso2ForSiteCountryName(countryName) {
  return SITE_ALIAS_TO_ISO2.get(String(countryName ?? "").trim()) || ""
}
