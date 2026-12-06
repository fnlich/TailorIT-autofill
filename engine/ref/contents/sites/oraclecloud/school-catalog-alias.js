// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getOracleSchoolCatalogAlias",
    () => getOracleSchoolCatalogAlias
  );
let ORACLE_SCHOOL_CATALOG_ALIASES = [
  {
    source: "The University of Wisconsin at Madison",
    label: "University of Wisconsin, Madison",
    search: "Wisconsin"
  },
  {
    source: "The University of Hong Kong",
    label: "The University of Hong Kong (HKU) University of Hong Kong" /*zh*/,
    search: "The University of Hong Kong"
  }
];
function getOracleSchoolCatalogAlias(schoolName) {
  let normalizedSchoolName = schoolName?.trim().replace(/\s+/g, " ").toLowerCase();
  return ORACLE_SCHOOL_CATALOG_ALIASES.find(alias => alias.source.toLowerCase() === normalizedSchoolName)
}
